import { z } from 'zod';
import { DRONE_AVAILABILITY, DRONE_CAPABILITIES } from '../models/DroneProvider.js';
import { DRONE_REQUEST_STATUSES } from '../models/DroneRequest.js';

export const listDroneProvidersQuerySchema = z.object({
  district: z.string().trim().max(80).optional(),
  capability: z.enum(DRONE_CAPABILITIES).optional(),
  maxRate: z.coerce.number().positive().optional(),
  search: z.string().trim().max(120).optional(),
});

export const createDroneProviderSchema = z.object({
  companyName: z.string().trim().min(3).max(140),
  pilotName: z.string().trim().min(2).max(100),
  dgcaUin: z.string().trim().min(4).max(40),
  rpcNumber: z.string().trim().max(40).optional().default(''),
  equipmentModel: z.string().trim().min(3).max(120),
  accuracyLabel: z.string().trim().max(60).optional().default('1.5 cm/px RTK'),
  districts: z.array(z.string().trim().min(2)).min(1),
  capabilities: z.array(z.enum(DRONE_CAPABILITIES)).min(1),
  dailyRateInr: z.coerce.number().min(1000).max(500000),
  contactPhone: z.string().trim().min(8).max(24),
  contactEmail: z.string().trim().email().max(120),
  availabilityStatus: z.enum(DRONE_AVAILABILITY).optional().default('Available'),
});

export const createDroneRequestSchema = z.object({
  providerId: z.string().trim().min(3).max(40),
  projectId: z.string().trim().min(3).max(40),
  surveyStage: z.enum(['Before', 'During', 'After', 'Audit']).default('After'),
  preferredDate: z.string().trim().min(4).max(30),
  deliverables: z.array(z.string().trim().min(2)).min(1).default(['RTK Orthophoto']),
  siteAreaHectares: z.coerce.number().min(0.1).max(10000).default(4.5),
  notes: z.string().trim().max(600).optional().default(''),
});

export const droneRequestParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid drone request ID'),
});

export const updateDroneRequestSchema = z.object({
  status: z.enum(DRONE_REQUEST_STATUSES),
});
