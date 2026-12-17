import { ActivityLog } from '../models/ActivityLog.js';

const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'token', 'accessToken', 'refreshToken', 'secret']);

function sanitizeMetadata(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(key)) {
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = sanitizeMetadata(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function extractRequestContext(req) {
  if (!req) {
    return { ipAddress: '', userAgent: '' };
  }
  const forwarded = req.headers['x-forwarded-for'];
  const ipAddress = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress || '';
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 300);
  return { ipAddress: String(ipAddress).slice(0, 100), userAgent };
}

export async function recordActivity({
  userId = null,
  actorRole = 'anonymous',
  action,
  entityType,
  entityId = '',
  description = '',
  metadata = {},
  req = null,
}) {
  try {
    const { ipAddress, userAgent } = extractRequestContext(req);
    return await ActivityLog.create({
      userId,
      actorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      description,
      metadata: sanitizeMetadata(metadata),
      ipAddress,
      userAgent,
    });
  } catch (err) {
    console.error('Failed to record ActivityLog:', err.message);
    return null;
  }
}
