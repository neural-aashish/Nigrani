import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isTest = process.env.NODE_ENV === 'test';

function normalizeServiceUrl(raw) {
  const value = String(raw || '').trim().replace(/\/+$/, '');
  if (!value) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (!value.includes('.') && !value.includes(':') && !value.startsWith('localhost')) {
    return `https://${value}.onrender.com`;
  }
  return value.includes(':') && !value.endsWith('.onrender.com')
    ? `http://${value}`
    : `https://${value}`;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  AI_SERVICE_URL: z
    .string()
    .default('http://127.0.0.1:8000')
    .transform(normalizeServiceUrl)
    .pipe(z.string().url()),
  AI_SERVICE_API_KEY: z.string().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('Nigrani <no-reply@nigrani.local>'),
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM: z.string().optional().default('Nigrani <onboarding@resend.dev>'),
  DEMO_AUTH_ENABLED: z
    .string()
    .optional()
    .default('false')
    .transform((value) => value === 'true'),
  AUTO_SEED_DEMO: z
    .string()
    .optional()
    .default('false')
    .transform((value) => value === 'true'),
});

const rawEnv = {
  ...process.env,
  ...(isTest
    ? {
        MONGODB_URI: process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/nigrani_ai_test',
        JWT_ACCESS_SECRET:
          process.env.JWT_ACCESS_SECRET || 'test-only-access-secret-32-chars-minimum-01',
        JWT_REFRESH_SECRET:
          process.env.JWT_REFRESH_SECRET || 'test-only-refresh-secret-32-chars-minimum-02',
        RESEND_API_KEY: process.env.TEST_RESEND_API_KEY || '',
      }
    : {}),
};

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed. Check backend/.env against backend/.env.example.');
}

export const env = parsed.data;
export const isSmtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
export const isResendConfigured = Boolean(env.RESEND_API_KEY);
export const isDemoAuthEnabled = env.DEMO_AUTH_ENABLED || env.NODE_ENV === 'development';
