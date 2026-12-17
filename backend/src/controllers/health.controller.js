import { env, isDemoAuthEnabled, isResendConfigured, isSmtpConfigured } from '../config/env.js';
import { getDbHealth } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function checkAiServiceHealth() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1200);
  try {
    const response = await fetch(`${env.AI_SERVICE_URL}/health`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      return { status: 'degraded', httpStatus: response.status };
    }
    const payload = await response.json();
    return { status: 'reachable', service: payload.service || 'nigrani-ai-service', version: payload.version || null };
  } catch {
    return { status: 'unreachable' };
  } finally {
    clearTimeout(timeout);
  }
}

export const getHealth = asyncHandler(async (_req, res) => {
  const [database, aiService] = await Promise.all([getDbHealth(), checkAiServiceHealth()]);

  const statusCode = database.status === 'connected' ? 200 : 503;

  return sendSuccess(res, {
    statusCode,
    message: database.status === 'connected' ? 'Nigrani AI API is operational' : 'Database unavailable',
    data: {
      service: 'nigrani-ai-backend',
      phase: 'Phase 2 — Project Management',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
      aiService,
      authCapabilities: {
        resendConfigured: isResendConfigured,
        smtpConfigured: isSmtpConfigured,
        demoAuthEnabled: isDemoAuthEnabled,
      },
    },
  });
});
