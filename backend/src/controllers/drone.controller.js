import crypto from 'node:crypto';
import { DroneProvider, DRONE_CAPABILITIES } from '../models/DroneProvider.js';
import { DroneRequest } from '../models/DroneRequest.js';
import { Project } from '../models/Project.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDroneProviders = asyncHandler(async (req, res) => {
  const { district, capability, maxRate, search } = req.validated.query;
  const filter = {};
  if (district) {
    filter.districts = new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (capability) {
    filter.capabilities = capability;
  }
  if (maxRate) {
    filter.dailyRateInr = { $lte: Number(maxRate) };
  }

  let providers = await DroneProvider.find(filter).sort({ verified: -1, rating: -1, dailyRateInr: 1 }).lean();
  const term = (search || '').trim().toLowerCase();
  if (term) {
    providers = providers.filter((p) =>
      [p.companyName, p.pilotName, p.providerId, p.dgcaUin, p.equipmentModel, ...(p.districts || []), ...(p.capabilities || [])]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }

  const allProviders = await DroneProvider.find({}).select('districts').lean();
  const districts = [...new Set(allProviders.flatMap((p) => p.districts || []))].sort();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Verified drone survey providers retrieved',
    data: {
      providers,
      capabilities: DRONE_CAPABILITIES,
      districts,
    },
  });
});

export const createDroneProvider = asyncHandler(async (req, res) => {
  const payload = req.body;
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const count = await DroneProvider.countDocuments();
  const providerId = `DRN-IND-${String(count + 1).padStart(2, '0')}${suffix}`;

  const created = await DroneProvider.create({
    ...payload,
    providerId,
    verified: true,
    completedSurveys: 0,
    rating: 4.9,
    createdBy: req.user._id,
    isDemoData: Boolean(req.user.isDemoAccount),
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DRONE_PROVIDER_REGISTERED',
    entityType: 'DroneProvider',
    entityId: created._id,
    description: `Registered drone survey operator ${created.companyName} (${created.providerId})`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Drone operator ${created.companyName} listed cleanly (${created.providerId}).`,
    data: { provider: created },
  });
});

export const listDroneRequests = asyncHandler(async (req, res) => {
  const query =
    req.user.role === 'admin' || req.user.role === 'auditor' || req.user.role === 'official'
      ? {}
      : { requestedBy: req.user._id };

  const requests = await DroneRequest.find(query).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Drone survey booking requests retrieved',
    data: { requests },
  });
});

export const createDroneRequest = asyncHandler(async (req, res) => {
  const { providerId, projectId, surveyStage, preferredDate, deliverables, siteAreaHectares, notes } = req.body;

  const [provider, project] = await Promise.all([
    DroneProvider.findOne({ providerId: providerId.toUpperCase() }),
    Project.findOne({ projectId: projectId.toUpperCase() }),
  ]);

  if (!provider) {
    throw new AppError(404, 'PROVIDER_NOT_FOUND', `Drone provider ${providerId} not found.`);
  }
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} not found.`);
  }

  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const requestCode = `DSR-2026-${suffix}`;
  const days = Math.max(1, Math.ceil(siteAreaHectares / 15));
  const estimatedFeeInr = provider.dailyRateInr * days;

  const created = await DroneRequest.create({
    requestCode,
    provider: provider._id,
    providerId: provider.providerId,
    providerName: provider.companyName,
    project: project._id,
    projectId: project.projectId,
    projectName: project.name,
    requestedBy: req.user._id,
    requestedByName: req.user.name,
    requesterRole: req.user.role,
    surveyStage,
    preferredDate,
    deliverables,
    siteAreaHectares,
    estimatedFeeInr,
    notes,
    status: 'Requested',
    operatorContactSnapshot: {
      pilotName: provider.pilotName,
      contactPhone: provider.contactPhone,
      contactEmail: provider.contactEmail,
      dgcaUin: provider.dgcaUin,
    },
    isDemoData: Boolean(req.user.isDemoAccount),
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DRONE_SURVEY_REQUESTED',
    entityType: 'DroneRequest',
    entityId: created._id,
    description: `Connected with ${provider.companyName} for ${project.projectId} (${surveyStage} survey)`,
    metadata: { requestCode, providerId: provider.providerId, projectId: project.projectId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Survey request ${requestCode} sent to ${provider.companyName}.`,
    data: { request: created },
  });
});

export const updateDroneRequestStatus = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const { status } = req.body;

  const reqDoc = await DroneRequest.findById(id);
  if (!reqDoc) {
    throw new AppError(404, 'REQUEST_NOT_FOUND', 'Drone survey request not found');
  }
  const canManage =
    req.user.role === 'admin' ||
    req.user.role === 'auditor' ||
    req.user.role === 'official' ||
    reqDoc.requestedBy.toString() === req.user._id.toString();
  if (!canManage) {
    throw new AppError(403, 'FORBIDDEN', 'Not authorized to update this survey request');
  }

  reqDoc.status = status;
  await reqDoc.save();

  return sendSuccess(res, {
    statusCode: 200,
    message: `Drone survey ${reqDoc.requestCode} marked ${status}.`,
    data: { request: reqDoc },
  });
});
