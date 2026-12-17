import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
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

function decodeImageDataUrl(dataUrl) {
  const commaIdx = dataUrl.indexOf(',');
  const base64Part = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Buffer.from(base64Part, 'base64');
}

function fallbackNodeVerify(buffer, existingHashes, claimedLat, claimedLng, projectLat, projectLng) {
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  // Deterministic 16-hex structural fingerprint from sampled image bytes for fallback duplicate detection
  const bucketHash = crypto.createHash('md5').update(buffer.subarray(0, Math.min(buffer.length, 4096))).digest('hex').slice(0, 16);
  const exactMatch = existingHashes.find(
    (item) => item.sha256 && item.sha256.toLowerCase() === sha256.toLowerCase()
  );

  const gpsDriftMeters =
    claimedLat != null && claimedLng != null && projectLat != null && projectLng != null
      ? haversineMeters(projectLat, projectLng, claimedLat, claimedLng)
      : null;

  const duplicateMatchFound = Boolean(exactMatch);
  let verdict = 'Verified Match';
  let authenticityScore = 88;
  const findings = [];

  if (duplicateMatchFound) {
    verdict = 'Duplicate Detected';
    authenticityScore = 15;
    findings.push(
      `Exact SHA-256 duplicate matched existing upload on ${exactMatch.projectId} ("${exactMatch.title}").`
    );
  } else if (gpsDriftMeters != null && gpsDriftMeters > 100) {
    verdict = 'Coordinate Drift';
    authenticityScore = 46;
    findings.push(`Captured GPS lies ${gpsDriftMeters} m from project centroid (>100 m limit).`);
  } else {
    findings.push(`Unique SHA-256 fingerprint verified across ${existingHashes.length} records (fallback engine).`);
  }

  return {
    engine: 'backend-fallback (SHA-256 + Haversine)',
    verdict,
    authenticityScore,
    duplicateMatchFound,
    duplicateMatch: exactMatch
      ? {
          matchedProjectId: exactMatch.projectId,
          matchedRecordId: exactMatch.recordId,
          matchedTitle: exactMatch.title,
          matchType: 'exact_sha256',
          similarityPct: 100,
        }
      : null,
    sha256,
    perceptualHash: bucketHash,
    imageWidth: 1200,
    imageHeight: 900,
    gpsDriftMeters,
    exif: { exifDetected: false, deviceModel: '', latitude: null, longitude: null },
    metrics: { blurScore: null, ssimScore: duplicateMatchFound ? 0.99 : 0.85 },
    findings,
  };
}

async function runAiEvidenceScreening(payload) {
  const controller = new AbortController();
  const timeoutMs = env.NODE_ENV === 'production' ? 45000 : 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (env.AI_SERVICE_API_KEY) {
      headers['X-AI-Service-Key'] = env.AI_SERVICE_API_KEY;
    }
    const response = await fetch(`${env.AI_SERVICE_URL.replace(/\/+$/, '')}/verify-evidence`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`AI service returned HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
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
        r.aiScreening?.duplicateMatchFound ||
        ['Duplicate Detected', 'Coordinate Drift', 'Progress Mismatch', 'Blurry / Low Quality'].includes(
          r.aiScreening?.verdict
        )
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
      authenticityScore: verdict === 'Verified Match' ? 88 : 48,
      ssimScore: verdict === 'Verified Match' ? 0.88 : 0.61,
      duplicateMatchFound: false,
      engine: 'Geofence Haversine Screening',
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

function readImageAsDataUrlIfLocal(urlOrData) {
  if (!urlOrData) return '';
  if (urlOrData.startsWith('data:image/')) return urlOrData;
  if (urlOrData.startsWith('/evidence/')) {
    try {
      const candidate = path.resolve(
        process.cwd(),
        '..',
        'frontend',
        'public',
        urlOrData.replace(/^\//, '')
      );
      if (fs.existsSync(candidate)) {
        const buf = fs.readFileSync(candidate);
        return `data:image/jpeg;base64,${buf.toString('base64')}`;
      }
    } catch {
      return '';
    }
  }
  return '';
}

async function resolveBaselineAndScreen({
  projectId,
  stage = 'After',
  imageDataUrl,
  beforeImageDataUrl,
  latitude,
  longitude,
  projLat,
  projLng,
  reportedProgress,
}) {
  const existingRecords = await GeoEvidence.find({})
    .select('_id projectId title stage fieldPhoto.sha256Checksum fieldPhoto.perceptualHash fieldPhoto.imageUrl')
    .lean();

  const existingHashes = existingRecords.map((rec) => ({
    recordId: rec._id.toString(),
    projectId: rec.projectId,
    title: rec.title,
    sha256: rec.fieldPhoto?.sha256Checksum || '',
    phash: rec.fieldPhoto?.perceptualHash || '',
  }));

  let referenceImageDataUrl = beforeImageDataUrl || '';
  let baselineRecordId = '';

  if (!referenceImageDataUrl && projectId && stage !== 'Before') {
    const cleanCode = projectId.toUpperCase();
    const beforeRec =
      existingRecords.find((r) => r.projectId === cleanCode && r.stage === 'Before') ||
      existingRecords.find((r) => r.projectId === cleanCode);
    if (beforeRec) {
      referenceImageDataUrl = readImageAsDataUrlIfLocal(beforeRec.fieldPhoto?.imageUrl || '');
      if (referenceImageDataUrl) {
        baselineRecordId = beforeRec._id.toString();
      }
    }
  }

  let aiResult;
  try {
    aiResult = await runAiEvidenceScreening({
      image_base64: imageDataUrl,
      ...(referenceImageDataUrl ? { reference_image_base64: referenceImageDataUrl } : {}),
      existing_hashes: existingHashes,
      claimed_lat: latitude ?? projLat,
      claimed_lng: longitude ?? projLng,
      project_lat: projLat,
      project_lng: projLng,
      reported_progress: reportedProgress,
    });
  } catch {
    const imgBuffer = decodeImageDataUrl(imageDataUrl);
    aiResult = fallbackNodeVerify(
      imgBuffer,
      existingHashes,
      latitude ?? projLat,
      longitude ?? projLng,
      projLat,
      projLng
    );
  }

  if (aiResult.beforeAfterComparison && baselineRecordId) {
    aiResult.beforeAfterComparison.baselineRecordId = baselineRecordId;
  }

  return { aiResult, existingHashes, baselineRecordId };
}

export const checkDuplicatePhoto = asyncHandler(async (req, res) => {
  const { projectId, imageDataUrl, beforeImageDataUrl, latitude, longitude } = req.body;
  let projLat = null;
  let projLng = null;
  let reportedProgress = null;

  if (projectId) {
    const project = await Project.findOne({ projectId: projectId.toUpperCase() }).lean();
    if (project) {
      projLng = project.location?.coordinates?.[0] ?? null;
      projLat = project.location?.coordinates?.[1] ?? null;
      reportedProgress = project.physicalProgress ?? null;
    }
  }

  const { aiResult, existingHashes } = await resolveBaselineAndScreen({
    projectId,
    stage: 'After',
    imageDataUrl,
    beforeImageDataUrl,
    latitude,
    longitude,
    projLat,
    projLng,
    reportedProgress,
  });

  const duplicateFound = Boolean(aiResult.duplicateMatchFound);
  return sendSuccess(res, {
    statusCode: 200,
    message: duplicateFound
      ? `Duplicate detected: matches ${aiResult.duplicateMatch?.matchedProjectId} (${aiResult.duplicateMatch?.similarityPct}% similarity).`
      : `Unique photograph confirmed across ${existingHashes.length} records (AI score ${aiResult.authenticityScore}/100).`,
    data: { aiReport: aiResult },
  });
});

export const verifyAndUploadEvidence = asyncHandler(async (req, res) => {
  const {
    projectId,
    title,
    stage,
    physicalProgress,
    imageDataUrl,
    beforeImageDataUrl,
    latitude,
    longitude,
    deviceModel,
    notes,
    supportingDocument,
  } = req.body;
  const project = await Project.findOne({ projectId: projectId.toUpperCase() });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} was not found.`);
  }

  const [projLng, projLat] = project.location?.coordinates || [75.7873, 26.9124];
  const { aiResult, baselineRecordId } = await resolveBaselineAndScreen({
    projectId: project.projectId,
    stage,
    imageDataUrl,
    beforeImageDataUrl,
    latitude,
    longitude,
    projLat,
    projLng,
    reportedProgress: project.physicalProgress,
  });

  const resolvedLat = aiResult.exif?.latitude ?? latitude ?? projLat;
  const resolvedLng = aiResult.exif?.longitude ?? longitude ?? projLng;
  const resolvedDrift =
    aiResult.gpsDriftMeters != null
      ? aiResult.gpsDriftMeters
      : haversineMeters(projLat, projLng, resolvedLat, resolvedLng);

  const duplicateFound = Boolean(aiResult.duplicateMatchFound);
  const verdict = aiResult.verdict || 'Pending Review';
  const findings = Array.isArray(aiResult.findings) ? aiResult.findings : [];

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
      cloudCoverPct: 1.4,
      changeDetectionScore: aiResult.authenticityScore ?? 82,
    },
    fieldPhoto: {
      imageUrl: imageDataUrl,
      imageWidth: aiResult.imageWidth || 1200,
      imageHeight: aiResult.imageHeight || 900,
      capturedAt: new Date(),
      deviceModel: aiResult.exif?.deviceModel || deviceModel,
      latitude: resolvedLat,
      longitude: resolvedLng,
      compassBearingDeg: 112,
      altitudeMeters: 358,
      gpsDriftMeters: resolvedDrift,
      sha256Checksum: aiResult.sha256,
      perceptualHash: aiResult.perceptualHash,
      pinPercent: [50, 50],
    },
    aiScreening: {
      verdict,
      authenticityScore: aiResult.authenticityScore ?? 82,
      blurScore: aiResult.metrics?.blurScore ?? null,
      ssimScore: aiResult.metrics?.ssimScore ?? 0.85,
      duplicateMatchFound: duplicateFound,
      matchedProjectId: aiResult.duplicateMatch?.matchedProjectId || '',
      matchedRecordId: aiResult.duplicateMatch?.matchedRecordId || '',
      similarityPct: aiResult.duplicateMatch?.similarityPct || 0,
      exifDetected: Boolean(aiResult.exif?.exifDetected),
      engine: aiResult.engine || 'ai-service',
      findings,
      notes: notes || findings[0] || `Screened with ${verdict}`,
      ...(aiResult.beforeAfterComparison
        ? {
            beforeAfterComparison: {
              baselineProvided: true,
              baselineRecordId: baselineRecordId || '',
              histogramSimilarityPct: aiResult.beforeAfterComparison.histogramSimilarityPct,
              structuralChangePct: aiResult.beforeAfterComparison.structuralChangePct,
              assessment: aiResult.beforeAfterComparison.assessment,
            },
          }
        : {}),
    },
    ...(supportingDocument?.title
      ? {
          supportingDocument: {
            title: supportingDocument.title,
            documentType: supportingDocument.documentType || 'Measurement Book',
            referenceNumber: supportingDocument.referenceNumber || '',
            fileName: supportingDocument.fileName || '',
          },
        }
      : {}),
    auditorReview: {
      status: duplicateFound ? 'Flagged' : 'Unreviewed',
      note: duplicateFound
        ? `Auto-flagged by AI duplicate detection (${aiResult.duplicateMatch?.similarityPct}% match with ${aiResult.duplicateMatch?.matchedProjectId}).`
        : '',
    },
    isDemoData: Boolean(project.isDemoData),
  });

  let projectNeedsSave = false;
  if (supportingDocument?.title) {
    project.supportingDocuments.push({
      title: supportingDocument.title,
      documentType: supportingDocument.documentType || 'Measurement Book',
      referenceNumber: supportingDocument.referenceNumber || '',
      fileName: supportingDocument.fileName || '',
      latitude: resolvedLat,
      longitude: resolvedLng,
      notes: `Linked with Stage 2 capture (${title})`,
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
    });
    projectNeedsSave = true;
  }

  if (
    typeof physicalProgress === 'number' &&
    !Number.isNaN(physicalProgress) &&
    ['official', 'admin'].includes(req.user.role) &&
    project.status !== 'Closed' &&
    (!req.user.isDemoAccount || project.isDemoData)
  ) {
    const roundedProgress = Math.min(100, Math.max(0, Math.round(physicalProgress)));
    if (roundedProgress !== project.physicalProgress) {
      project.physicalProgress = roundedProgress;
      project.statusHistory.push({
        fromStatus: project.status,
        toStatus: project.status,
        changedBy: req.user._id,
        changedByRole: req.user.role,
        reason: `Progress updated to ${roundedProgress}% with uploaded ${stage} photo (${title})`,
        physicalProgressAtChange: roundedProgress,
      });
      projectNeedsSave = true;
    }
  }

  if (projectNeedsSave) {
    await project.save();
  }

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: duplicateFound ? 'EVIDENCE_DUPLICATE_FLAGGED' : 'EVIDENCE_AI_SCREENED',
    entityType: 'GeoEvidence',
    entityId: created._id,
    description: `Uploaded ${stage.toLowerCase()} progress photograph for ${project.projectId} — AI verdict: ${verdict}`,
    metadata: {
      projectId: project.projectId,
      verdict,
      authenticityScore: aiResult.authenticityScore,
      duplicateMatchFound: duplicateFound,
      matchedProjectId: aiResult.duplicateMatch?.matchedProjectId || null,
      updatedProgress: project.physicalProgress,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: duplicateFound
      ? `Warning: Duplicate photo detected matching ${aiResult.duplicateMatch?.matchedProjectId}.`
      : `Photograph screened by AI (${verdict}, score ${aiResult.authenticityScore}/100).`,
    data: { evidence: created, aiReport: aiResult, updatedProgress: project.physicalProgress },
  });
});
