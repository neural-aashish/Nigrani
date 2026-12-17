import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  if (raw.startsWith('/')) {
    return raw.endsWith('/api') ? raw : `${raw}/api`;
  }
  const schemeMatch = raw.match(/^https?:\/\//i);
  const withoutScheme = raw.replace(/^https?:\/\//i, '');
  const hostOnly = withoutScheme.split('/')[0];
  const needsRenderDomain =
    hostOnly &&
    !hostOnly.includes('.') &&
    !hostOnly.startsWith('localhost') &&
    !hostOnly.includes(':');
  const normalized = needsRenderDomain
    ? `${hostOnly}.onrender.com${withoutScheme.slice(hostOnly.length)}`
    : withoutScheme;
  const withScheme = schemeMatch ? `${schemeMatch[0]}${normalized}` : `https://${normalized}`;
  return withScheme.endsWith('/api') ? withScheme : `${withScheme}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let inMemoryAccessToken = null;
let refreshPromise = null;
let onUnauthorizedCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function registerUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthRefreshCall =
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRefreshCall) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post('/auth/refresh')
            .then((res) => {
              const newToken = res.data?.data?.accessToken || null;
              setAccessToken(newToken);
              return newToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const refreshedToken = await refreshPromise;
        if (refreshedToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        setAccessToken(null);
        if (onUnauthorizedCallback) {
          onUnauthorizedCallback();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'An unexpected error occurred') {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export function getApiErrorCode(err) {
  return err?.response?.data?.error?.code || null;
}

export function getApiFieldErrors(err) {
  return err?.response?.data?.error?.details?.fieldErrors || {};
}
