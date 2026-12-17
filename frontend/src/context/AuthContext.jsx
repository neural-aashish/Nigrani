import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, registerUnauthorizedHandler, setAccessToken } from '../lib/api';

const AuthContext = createContext(null);
const SESSION_HINT_KEY = 'nigrani_session_hint';
let bootstrapRefreshPromise = null;

function setSessionHint(active) {
  try {
    if (active) {
      window.localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

function hasSessionHint() {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export const ROLE_HOME_PATHS = {
  admin: '/admin/dashboard',
  official: '/official/dashboard',
  auditor: '/auditor/dashboard',
  citizen: '/citizen/dashboard',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setSessionHint(false);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      if (!hasSessionHint()) {
        if (active) setIsBootstrapping(false);
        return;
      }

      try {
        if (!bootstrapRefreshPromise) {
          bootstrapRefreshPromise = api
            .post('/auth/refresh', undefined, { timeout: 10000 })
            .finally(() => {
              bootstrapRefreshPromise = null;
            });
        }
        const res = await bootstrapRefreshPromise;
        if (!active) return;
        const payload = res.data?.data;
        setAccessToken(payload?.accessToken || null);
        setUser(payload?.user || null);
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
        setSessionHint(false);
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    }

    bootstrapSession();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    const payload = res.data?.data;
    setAccessToken(payload?.accessToken || null);
    setUser(payload?.user || null);
    setSessionHint(true);
    return payload;
  }, []);

  const requestOtp = useCallback(async ({ email, purpose = 'login' }) => {
    const res = await api.post('/auth/otp/request', { email, purpose });
    return res.data;
  }, []);

  const verifyOtp = useCallback(async ({ email, otp, purpose = 'login', registration }) => {
    const res = await api.post('/auth/otp/verify', { email, otp, purpose, registration });
    const payload = res.data?.data;
    if (!payload?.requiresApproval && payload?.accessToken) {
      setAccessToken(payload.accessToken);
      setUser(payload.user || null);
      setSessionHint(true);
    }
    return res.data;
  }, []);

  const demoLogin = useCallback(async (accessId) => {
    const res = await api.post('/auth/demo-login', { accessId });
    const payload = res.data?.data;
    setAccessToken(payload?.accessToken || null);
    setUser(payload?.user || null);
    setSessionHint(true);
    return payload;
  }, []);

  const register = useCallback(async (registrationData) => {
    const res = await api.post('/auth/register', registrationData);
    const payload = res.data?.data;
    if (!payload?.requiresApproval && payload?.accessToken) {
      setAccessToken(payload.accessToken);
      setUser(payload.user || null);
      setSessionHint(true);
    }
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    const loadedUser = res.data?.data?.user || null;
    setUser(loadedUser);
    return loadedUser;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      login,
      requestOtp,
      verifyOtp,
      demoLogin,
      register,
      logout,
      logoutAll,
      refreshProfile,
      setUser,
    }),
    [user, isBootstrapping, login, requestOtp, verifyOtp, demoLogin, register, logout, logoutAll, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
