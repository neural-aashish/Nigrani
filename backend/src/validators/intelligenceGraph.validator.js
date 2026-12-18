import { z } from 'zod';

export const intelligenceGraphQuerySchema = z.object({
  projectId: z.string().trim().max(60).optional(),
  clusterId: z.string().trim().max(40).optional(),
  district: z.string().trim().max(120).optional(),
  signalType: z
    .enum(['all', 'image', 'invoice', 'location', 'financial', 'contractor'])
    .optional()
    .default('all'),
});

export const focusProjectParamSchema = z.object({
  projectId: z.string().trim().min(2).max(60),
});

export const nodeQuerySchema = z.object({
  nodeId: z.string().trim().min(2).max(180),
});

export const extractInvoiceSchema = z
  .object({
    fileName: z.string().trim().max(180).optional().default(''),
    mimeType: z.string().trim().max(100).optional().default(''),
    fileDataUrl: z.string().max(4_500_000).optional().default(''),
    rawText: z.string().max(25_000).optional().default(''),
  })
  .refine((data) => Boolean(data.fileDataUrl?.trim() || data.rawText?.trim()), {
    message: 'Provide an invoice PDF/text file or raw invoice text to extract identifiers.',
    path: ['rawText'],
  });
