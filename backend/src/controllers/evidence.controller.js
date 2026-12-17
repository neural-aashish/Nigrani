import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Project } from '../models/Project.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export const listEvidence = asyncHandler(async (req, res) => {
  const { projectId, district, stage, verdict, reviewStatus, search } = req.validated.query;

  const projectVisibility =
    !req.user || req.user.role === 'citizen'
      ? { status: { $ne: 'Draft' } }
      : req.user.role === 'official'
        ? { $or: [{ status: { $ne: 'Draft' } }, { createdBy: req.user._id }] }
        : {};

  const projectQuery = { ...projectVisibility };
  if (district) {
    projectQuery.district = new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }

  const visibleProjects = await Project.find(projectQuery)
    .select(
      '_id projectId name category department district block gramPanchayat village exactLocation status sanctionedBudget fundsReleased reportedExpenditure physicalProgress location isDemoData'
    )
    .lean();

  const projectMap = new Map(visibleProjects.map((p) => [p._id.toString(), p]));
  const visibleProjectIds = visibleProjects.map((p) => p._id);

  const filter = { project: { $in: visibleProjectIds } };
  if (projectId) filter.projectId = projectId.toUpperCase();
  if (stage) filter.stage = stage;
  if (verdict) filter['aiScreening.verdict'] = verdict;
  if (reviewStatus) filter['auditorReview.status'] = reviewStatus;

  const allRecords = await GeoEvidence.find(filter).sort({ 'fieldPhoto.capturedAt': -1 }).lean();

  const searchTerm = (search || '').trim().toLowerCase();
  const records = [];
  for (const item of allRecords) {
    const proj = projectMap.get(item.project.toString());
    if (!proj) continue;
    const enriched = {
      ...item,
      projectInfo: {
        ...proj,
        latitude: proj.location?.coordinates?.[1] ?? null,
        longitude: proj.location?.coordinates?.[0] ?? null,
      },
    };
    if (searchTerm) {
      const haystack = [
        item.projectId,
        item.title,
        proj.name,
        proj.village,
        proj.gramPanchayat,
        proj.district,
        item.aiScreening?.verdict,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchTerm)) continue;
    }
    records.push(enriched);
  }

  const districts = [...new Set(visibleProjects.map((p) => p.district).filter(Boolean))].sort();
  const summary = {
    totalRecords: records.length,
    verifiedCount: records.filter((r) => r.auditorReview?.status === 'Verified').length,
    flaggedCount: records.filter(
      (r) =>
        r.auditorReview?.status === 'Flagged' ||
        r.aiScreening?.verdict === 'Coordinate Drift' ||
        r.aiScreening?.verdict === 'Progress Mismatch'
    ).length,
    pendingReviewCount: records.filter((r) => r.auditorReview?.status === 'Unreviewed').length,
    districts,
  };

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Satellite and geo-tagged evidence records retrieved',
    data: { records, summary },
  });
});

export const getProjectEvidence = asyncHandler(async (req, res) => {
  const trimmed = String(req.params.id || '').trim();
  let project = null;
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    project = await Project.findById(trimmed).lean();
  }
  if (!project) {
    project = await Project.findOne({ projectId: trimmed.toUpperCase() }).lean();
  }
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  if (project.status === 'Draft') {
    const canSeeDraft =
      req.user &&
      (req.user.role === 'admin' ||
        req.user.role === 'auditor' ||
        (req.user.role === 'official' && project.createdBy?.toString() === req.user._id.toString()));
    if (!canSeeDraft) {
      throw new AppError(403, 'PROJECT_NOT_PUBLIC', 'Draft project evidence is restricted');
    }
  }

  const records = await GeoEvidence.find({ project: project._id })
    .sort({ 'fieldPhoto.capturedAt': -1 })
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project satellite and geo-tagged evidence retrieved',
    data: {
      projectId: project.projectId,
      records,
    },
  });
});

export const reviewEvidence = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const { status, note } = req.body;

  const evidence = await GeoEvidence.findById(id);
  if (!evidence) {
    throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence record not found');
  }

  const previousStatus = evidence.auditorReview?.status || 'Unreviewed';
  evidence.auditorReview = {
    status,
    note,
    reviewedBy: req.user._id,
    reviewedByName: req.user.name,
    reviewedAt: new Date(),
  };
  await evidence.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'EVIDENCE_REVIEWED',
    entityType: 'GeoEvidence',
    entityId: evidence._id,
    description: `Marked ${evidence.projectId} (${evidence.stage}) evidence as ${status}`,
    metadata: {
      projectId: evidence.projectId,
      previousStatus,
      newStatus: status,
      note,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Evidence verification updated to ${status}.`,
    data: { evidence },
  });
});

export const createEvidence = asyncHandler(async (req, res) => {
  const { projectId, title, stage, latitude, longitude, deviceModel, notes } = req.body;
  const project = await Project.findOne({ projectId: projectId.toUpperCase() });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} was not found.`);
  }

  const [projLng, projLat] = project.location?.coordinates || [longitude, latitude];
  const gpsDriftMeters = haversineMeters(projLat, projLng, latitude, longitude);
  const verdict = gpsDriftMeters > 50 ? 'Coordinate Drift' : 'Verified Match';
  const sha256Checksum = crypto
    .createHash('sha256')
    .update(`${project.projectId}:${latitude}:${longitude}:${Date.now()}`)
    .digest('hex');
  const perceptualHash = crypto.randomBytes(8).toString('hex');

  const created = await GeoEvidence.create({
    project: project._id,
    projectId: project.projectId,
    title,
    stage,
    satellitePass: {
      provider: 'Simulated Sentinel-2 / Cartosat Orthophoto (Demo)',
      resolutionLabel: '0.5 m / px · Nadir Orthophoto',
      beforeCapturedAt: project.startDate,
      afterCapturedAt: new Date(),
      beforeImageUrl: '/evidence/sat-road-before.jpg',
      afterImageUrl: '/evidence/sat-road-after.jpg',
      cloudCoverPct: 1.8,
      changeDetectionScore: 76,
    },
    fieldPhoto: {
      imageUrl: '/evidence/field-road-paving.jpg',
      capturedAt: new Date(),
      deviceModel,
      latitude,
      longitude,
      compassBearingDeg: 118,
      altitudeMeters: 356,
      gpsDriftMeters,
      sha256Checksum,
      perceptualHash,
      pinPercent: [52, 48],
    },
    aiScreening: {
      verdict,
      ssimScore: verdict === 'Verified Match' ? 0.88 : 0.61,
      duplicateMatchFound: false,
      notes:
        notes ||
        (gpsDriftMeters > 50
          ? `GPS capture offset (${gpsDriftMeters} m) exceeds the 50 m project geofence.`
          : `GPS capture lies ${gpsDriftMeters} m from registered project centroid.`),
    },
    auditorReview: {
      status: 'Unreviewed',
      note: '',
    },
    isDemoData: true,
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'EVIDENCE_RECORDED',
    entityType: 'GeoEvidence',
    entityId: created._id,
    description: `Recorded geo-tagged evidence check-in for ${project.projectId}`,
    metadata: { projectId: project.projectId, gpsDriftMeters, verdict },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Geo-tagged evidence record saved.',
    data: { evidence: created },
  });
});
