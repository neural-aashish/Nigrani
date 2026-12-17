import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: passwordSchema,
  role: z.enum(['citizen', 'official', 'auditor']).default('citizen'),
  department: z.string().trim().max(150).optional().default(''),
  designation: z.string().trim().max(150).optional().default(''),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\-\s()]*$/, 'Phone number contains invalid characters')
    .optional()
    .default(''),
  assignedDistricts: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
  assignedPanchayats: z.array(z.string().trim().min(1).max(120)).max(50).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const otpRequestSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  purpose: z.enum(['login', 'register']).default('login'),
});

export const otpVerifySchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digit code'),
  purpose: z.enum(['login', 'register']).default('login'),
  registration: z
    .object({
      name: z.string().trim().min(2).max(120),
      password: passwordSchema,
      role: z.enum(['citizen', 'official', 'auditor']).default('citizen'),
      department: z.string().trim().max(150).optional().default(''),
      designation: z.string().trim().max(150).optional().default(''),
      phone: z.string().trim().max(20).optional().default(''),
      assignedDistricts: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
      assignedPanchayats: z.array(z.string().trim().min(1).max(120)).max(50).optional().default([]),
    })
    .optional(),
});

export const demoLoginSchema = z.object({
  accessId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(AUTHOR|JUDGE)-[A-Z0-9-]{4,48}$/, 'Enter a valid Author ID or Judge ID (e.g. AUTHOR-NIGRANI-01 or JUDGE-CITIZEN-01)'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120).optional(),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\-\s()]*$/, 'Phone number contains invalid characters')
    .optional(),
  department: z.string().trim().max(150).optional(),
  designation: z.string().trim().max(150).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Valid reset token is required'),
  newPassword: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Valid verification token is required'),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid session ID format'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
});
