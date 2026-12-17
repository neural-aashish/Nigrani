import { z } from 'zod';
import { AUDIT_ACTION_TYPES } from '../models/AuditAction.js';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '../models/Complaint.js';

export const addProjectDocumentSchema = z.object({
  title: z.string().trim().min(3, 'Document title must be at least 3 characters').max(160),
  documentType: z.string().trim().min(2).max(80).default('Measurement Book'),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  fileName: z.string().trim().max(160).optional().default(''),
  mimeType: z.string().trim().max(100).optional().default(''),
  fileDataUrl: z
    .string()
    .trim()
    .max(5_000_000)
    .optional()
    .default('')
    .refine(
      (val) => !val || /^data:(image\/(jpeg|jpg|png|webp)|application\/pdf);base64,/i.test(val),
      'Supporting file must be a PDF, JPEG, PNG, or WebP document'
    ),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || /^https?:\/\//i.test(val) || val.startsWith('/'), {
      message: 'Document URL must be http(s) or relative path',
    }),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  notes: z.string().trim().max(500).optional().default(''),
});

export const createComplaintSchema = z.object({
  projectId: z.string().trim().min(3).max(40),
  citizenName: z.string().trim().min(2, 'Enter your name').max(120).optional(),
  citizenContact: z.string().trim().max(140).optional().default(''),
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z
    .string()
    .trim()
    .min(10, 'Describe the field issue in at least 10 characters')
    .max(1500),
  locationNote: z.string().trim().max(200).optional().default(''),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES),
  resolutionNote: z
    .string()
    .trim()
    .min(4, 'Provide resolution or investigation notes')
    .max(800),
});

export const createAuditActionSchema = z.object({
  projectId: z.string().trim().min(3).max(40),
  actionType: z.enum(AUDIT_ACTION_TYPES),
  summary: z.string().trim().min(4, 'Action summary is required').max(240),
  details: z.string().trim().min(8, 'Provide detailed findings or clarification question').max(2000),
  dueDate: z.coerce.date().optional().nullable(),
  flagProject: z.boolean().optional().default(false),
});

export const respondAuditActionSchema = z.object({
  officialResponse: z
    .string()
    .trim()
    .min(6, 'Provide official response or clarification')
    .max(2000),
  officialDocumentRef: z.string().trim().max(120).optional().default(''),
});

export const resolveAuditActionSchema = z.object({
  resolutionOutcome: z
    .string()
    .trim()
    .min(5, 'Record final auditor resolution summary')
    .max(800),
  newProjectStatus: z.string().trim().max(40).optional(),
});
