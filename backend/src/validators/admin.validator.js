import { z } from 'zod';
import { ACCOUNT_STATUSES, USER_ROLES } from '../models/User.js';

export const createDemoUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.enum(['citizen', 'auditor', 'official']),
  department: z.string().trim().max(150).optional().default(''),
  designation: z.string().trim().max(150).optional().default(''),
  district: z.string().trim().max(100).optional().default(''),
  gramPanchayat: z.string().trim().max(120).optional().default(''),
});

export const updateDemoUserSchema = z.object({
  accountStatus: z.enum(['active', 'suspended']),
});

export const userIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.enum(USER_ROLES).optional(),
  accountStatus: z.enum(ACCOUNT_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminUpdateUserSchema = z
  .object({
    accountStatus: z.enum(ACCOUNT_STATUSES).optional(),
    role: z.enum(USER_ROLES).optional(),
    approvalNote: z.string().trim().max(500).optional(),
    department: z.string().trim().max(150).optional(),
    designation: z.string().trim().max(150).optional(),
    assignedDistricts: z.array(z.string().trim().min(1).max(100)).max(25).optional(),
    assignedPanchayats: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const listActivityLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().trim().max(80).optional(),
  actorRole: z.string().trim().max(40).optional(),
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid userId filter')
    .optional(),
  search: z.string().trim().max(120).optional(),
});
