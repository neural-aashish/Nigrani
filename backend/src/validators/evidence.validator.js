import { z } from 'zod';
import {
  AI_VERDICTS,
  AUDITOR_REVIEW_STATUSES,
  EVIDENCE_STAGES,
} from '../models/GeoEvidence.js';

export const evidenceIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid evidence record ID'),
});

export const listEvidenceQuerySchema = z.object({
  projectId: z.string().trim().max(40).optional(),
  district: z.string().trim().max(100).optional(),
  stage: z.enum(EVIDENCE_STAGES).optional(),
  verdict: z.enum(AI_VERDICTS).optional(),
  reviewStatus: z.enum(AUDITOR_REVIEW_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
});

export const reviewEvidenceSchema = z.object({
  status: z.enum(AUDITOR_REVIEW_STATUSES),
  note: z.string().trim().max(600).optional().default(''),
});

export const createEvidenceSchema = z.object({
  projectId: z.string().trim().min(3).max(40),
  title: z.string().trim().min(3).max(200),
  stage: z.enum(EVIDENCE_STAGES).default('During'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  deviceModel: z.string().trim().max(120).optional().default('Field Mobile GPS · EXIF v2.3'),
  notes: z.string().trim().max(600).optional().default(''),
});

const imageDataUrlRule = z
  .string()
  .trim()
  .min(32)
  .max(8_000_000)
  .refine(
    (val) => /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(val),
    'Upload a valid JPEG, PNG, or WebP photograph'
  );

export const verifyUploadEvidenceSchema = z.object({
  projectId: z.string().trim().min(3).max(40),
  title: z.string().trim().min(3).max(200),
  stage: z.enum(EVIDENCE_STAGES).default('After'),
  physicalProgress: z.coerce.number().min(0).max(100).optional(),
  imageDataUrl: imageDataUrlRule,
  beforeImageDataUrl: imageDataUrlRule.optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  deviceModel: z.string().trim().max(120).optional().default('Official Site Upload · Web Portal'),
  notes: z.string().trim().max(600).optional().default(''),
  supportingDocument: z
    .object({
      title: z.string().trim().min(2).max(160),
      documentType: z.string().trim().max(80).optional().default('Measurement Book'),
      referenceNumber: z.string().trim().max(80).optional().default(''),
      fileName: z.string().trim().max(160).optional().default(''),
    })
    .optional(),
});

export const checkDuplicateSchema = z.object({
  projectId: z.string().trim().max(40).optional(),
  imageDataUrl: imageDataUrlRule,
  beforeImageDataUrl: imageDataUrlRule.optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});
