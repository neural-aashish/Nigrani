import { z } from 'zod';
import { PROJECT_CATEGORIES, PROJECT_STATUSES } from '../models/Project.js';

const supportingDocSchema = z.object({
  title: z.string().trim().min(2).max(160),
  documentType: z.string().trim().max(80).optional().default('Work Order'),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || /^https?:\/\//i.test(val) || val.startsWith('/'), {
      message: 'Document URL must be http(s) or relative path',
    }),
});

const contractorDetailsSchema = z
  .object({
    registrationNumber: z.string().trim().max(80).optional().default(''),
    contactPerson: z.string().trim().max(120).optional().default(''),
    phone: z.string().trim().max(25).optional().default(''),
    address: z.string().trim().max(300).optional().default(''),
  })
  .optional()
  .default({});

const boundarySchema = z
  .object({
    type: z.enum(['Polygon', 'MultiPolygon']),
    coordinates: z.any(),
  })
  .optional()
  .nullable();

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(200),
    description: z.string().trim().min(10, 'Project description must be at least 10 characters').max(3000),
    category: z.enum(PROJECT_CATEGORIES),
    department: z.string().trim().min(2, 'Department is required').max(160),
    state: z.string().trim().min(2).max(100).default('Rajasthan'),
    district: z.string().trim().min(2, 'District is required').max(120),
    block: z.string().trim().min(2, 'Block is required').max(120),
    gramPanchayat: z.string().trim().min(2, 'Gram Panchayat is required').max(120),
    village: z.string().trim().min(2, 'Village is required').max(120),
    exactLocation: z.string().trim().min(3, 'Exact site location is required').max(300),
    latitude: z.coerce.number().min(-90, 'Latitude must be >= -90').max(90, 'Latitude must be <= 90'),
    longitude: z.coerce.number().min(-180, 'Longitude must be >= -180').max(180, 'Longitude must be <= 180'),
    boundary: boundarySchema,
    contractorName: z.string().trim().min(2, 'Contractor name is required').max(180),
    contractorDetails: contractorDetailsSchema,
    sanctionedBudget: z.coerce.number().min(0, 'Sanctioned budget cannot be negative'),
    fundsReleased: z.coerce.number().min(0, 'Funds released cannot be negative').optional().default(0),
    reportedExpenditure: z.coerce.number().min(0, 'Reported expenditure cannot be negative').optional().default(0),
    physicalProgress: z.coerce.number().min(0).max(100).optional().default(0),
    financialYear: z.string().trim().max(20).optional().default('2026-27'),
    startDate: z.coerce.date(),
    expectedCompletionDate: z.coerce.date(),
    initialStatus: z.enum(['Draft', 'Submitted']).optional().default('Draft'),
    supportingDocuments: z.array(supportingDocSchema).max(20).optional().default([]),
  })
  .refine((data) => data.expectedCompletionDate >= data.startDate, {
    message: 'Expected completion date must be on or after the start date',
    path: ['expectedCompletionDate'],
  });

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(10).max(3000).optional(),
    category: z.enum(PROJECT_CATEGORIES).optional(),
    department: z.string().trim().min(2).max(160).optional(),
    state: z.string().trim().min(2).max(100).optional(),
    district: z.string().trim().min(2).max(120).optional(),
    block: z.string().trim().min(2).max(120).optional(),
    gramPanchayat: z.string().trim().min(2).max(120).optional(),
    village: z.string().trim().min(2).max(120).optional(),
    exactLocation: z.string().trim().min(3).max(300).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    boundary: boundarySchema,
    contractorName: z.string().trim().min(2).max(180).optional(),
    contractorDetails: contractorDetailsSchema,
    physicalProgress: z.coerce.number().min(0).max(100).optional(),
    startDate: z.coerce.date().optional(),
    expectedCompletionDate: z.coerce.date().optional(),
    supportingDocuments: z.array(supportingDocSchema).max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  })
  .refine(
    (data) =>
      !(data.startDate && data.expectedCompletionDate) ||
      data.expectedCompletionDate >= data.startDate,
    {
      message: 'Expected completion date must be on or after start date',
      path: ['expectedCompletionDate'],
    }
  );

export const transitionStatusSchema = z.object({
  toStatus: z.enum(PROJECT_STATUSES),
  reason: z.string().trim().min(3, 'Provide a reason for the status change').max(500),
  physicalProgress: z.coerce.number().min(0).max(100).optional(),
  actualCompletionDate: z.coerce.date().optional().nullable(),
});

export const assignAuditorSchema = z.object({
  auditorId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Valid auditor user ID is required'),
});

export const addTrancheSchema = z.object({
  amount: z.coerce.number().positive('Tranche release amount must be positive'),
  releaseDate: z.coerce.date(),
  referenceNumber: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().max(400).optional().default(''),
});

export const updateBudgetSchema = z
  .object({
    sanctionedAmount: z.coerce.number().min(0).optional(),
    releasedAmount: z.coerce.number().min(0).optional(),
    reportedExpenditure: z.coerce.number().min(0).optional(),
    financialYear: z.string().trim().max(20).optional(),
    reason: z.string().trim().min(3, 'Audit reason for budget update is required').max(500),
  })
  .refine(
    (data) =>
      data.sanctionedAmount !== undefined ||
      data.releasedAmount !== undefined ||
      data.reportedExpenditure !== undefined ||
      data.financialYear !== undefined,
    { message: 'Provide at least one budget value to update' }
  );

export const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(120).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  district: z.string().trim().max(120).optional(),
  gramPanchayat: z.string().trim().max(120).optional(),
  block: z.string().trim().max(120).optional(),
  village: z.string().trim().max(120).optional(),
  overdueOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  mine: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  assignedToMe: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  sortBy: z
    .enum(['newest', 'budgetDesc', 'deadlineAsc', 'progressDesc'])
    .optional()
    .default('newest'),
});

export const createPanchayatSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().max(40).optional(),
  block: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(120).default('Rajasthan'),
  population: z.coerce.number().int().min(0).optional().default(0),
  latitude: z.coerce.number().min(-90).max(90).optional().default(26.9124),
  longitude: z.coerce.number().min(-180).max(180).optional().default(75.7873),
});

export const createContractorSchema = z.object({
  name: z.string().trim().min(2).max(180),
  registrationNumber: z.string().trim().max(80).optional(),
  contactPerson: z.string().trim().max(120).optional().default(''),
  phone: z.string().trim().max(25).optional().default(''),
  email: z.string().trim().email().optional().or(z.literal('')).default(''),
  address: z.string().trim().max(300).optional().default(''),
});
