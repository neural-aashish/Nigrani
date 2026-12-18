import { z } from 'zod';

const dataUrlImageRegex = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const dataUrlVideoRegex = /^data:video\/(webm|mp4|quicktime);base64,[A-Za-z0-9+/=]+$/i;

export const siteDnaProjectParamSchema = z.object({
  projectId: z.string().trim().min(2).max(60),
});

export const siteDnaInspectionParamSchema = z.object({
  inspectionId: z.string().trim().min(3).max(80),
});

export const createSiteDnaBaselineSchema = z.object({
  imagesBase64: z
    .array(z.string().trim().regex(dataUrlImageRegex, 'Images must be PNG, JPEG, or WebP data URLs'))
    .min(1, 'Provide at least 1 baseline site photograph')
    .max(4),
  landmarksHint: z.array(z.string().trim().min(2).max(160)).max(12).optional().default([]),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const generateChallengeSchema = z.object({
  targetSection: z.string().trim().max(160).optional().default(''),
});

export const submitSiteDnaInspectionSchema = z
  .object({
    inspectionLabel: z.string().trim().min(3).max(140),
    stage: z.enum(['Before', 'During', 'After']).optional().default('During'),
    reportedProgress: z.number().min(0).max(100),
    challengeId: z.string().trim().max(80).optional().default(''),
    promptText: z.string().trim().max(400).optional().default(''),
    panDirection: z.enum(['left_to_right', 'right_to_left']).optional().default('left_to_right'),
    targetLandmark: z.string().trim().max(160).optional().default(''),
    framesBase64: z
      .array(z.string().trim().regex(dataUrlImageRegex, 'Frames must be PNG, JPEG, or WebP data URLs'))
      .max(8)
      .optional()
      .default([]),
    videoBase64: z
      .string()
      .trim()
      .regex(dataUrlVideoRegex, 'Video must be WebM or MP4 data URL')
      .optional(),
    claimedLat: z.number().min(-90).max(90).optional(),
    claimedLng: z.number().min(-180).max(180).optional(),
    durationSec: z.number().min(1).max(30).optional().default(5),
    deviceSensors: z
      .object({
        userAgent: z.string().trim().max(240).optional().default(''),
        hasOrientationSensor: z.boolean().optional().default(false),
        panBetaDeltaDeg: z.number().nullable().optional().default(null),
        captureMode: z.string().trim().max(60).optional().default('live_camera'),
      })
      .optional()
      .default({}),
  })
  .refine((data) => (data.framesBase64 && data.framesBase64.length > 0) || Boolean(data.videoBase64), {
    message: 'Provide at least 1 captured frame or a 5-second live site video clip.',
    path: ['framesBase64'],
  });

export const reviewSiteDnaInspectionSchema = z.object({
  status: z.enum(['Verified', 'Flagged', 'Uncertain']),
  note: z.string().trim().max(600).optional().default(''),
});
