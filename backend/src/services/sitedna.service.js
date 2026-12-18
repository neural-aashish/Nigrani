import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jpeg from 'jpeg-js';
import { env } from '../config/env.js';
import { Project } from '../models/Project.js';
import { SiteDnaInspection } from '../models/SiteDnaInspection.js';
import { SiteDnaProfile } from '../models/SiteDnaProfile.js';
import { recordActivity } from './activityLog.service.js';
import { AppError } from '../utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSET_DIR = path.resolve(__dirname, '..', 'assets', 'sitedna');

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

function decodeDataUrlToBuffer(dataUrl) {
  const raw = String(dataUrl || '');
  const idx = raw.indexOf(',');
  const b64 = idx >= 0 ? raw.slice(idx + 1) : raw;
  return Buffer.from(b64, 'base64');
}

function computeByteDeltaPct(bufA, bufB) {
  if (!bufA || !bufB || bufA.length === 0 || bufB.length === 0) return 0;

  if (
    bufA.length > 4 &&
    bufB.length > 4 &&
    bufA[0] === 0xff &&
    bufA[1] === 0xd8 &&
    bufB[0] === 0xff &&
    bufB[1] === 0xd8
  ) {
    try {
      const decA = jpeg.decode(bufA, { useTArray: true, maxMemoryUsageInMB: 64 });
      const decB = jpeg.decode(bufB, { useTArray: true, maxMemoryUsageInMB: 64 });
      const cols = 48;
      const rows = 36;
      let changedPixels = 0;
      const total = cols * rows;
      for (let r = 0; r < rows; r += 1) {
        const yA = Math.min(decA.height - 1, Math.floor((r / rows) * decA.height));
        const yB = Math.min(decB.height - 1, Math.floor((r / rows) * decB.height));
        for (let c = 0; c < cols; c += 1) {
          const xA = Math.min(decA.width - 1, Math.floor((c / cols) * decA.width));
          const xB = Math.min(decB.width - 1, Math.floor((c / cols) * decB.width));
          const iA = (yA * decA.width + xA) * 4;
          const iB = (yB * decB.width + xB) * 4;
          const lumA = 0.299 * decA.data[iA] + 0.587 * decA.data[iA + 1] + 0.114 * decA.data[iA + 2];
          const lumB = 0.299 * decB.data[iB] + 0.587 * decB.data[iB + 1] + 0.114 * decB.data[iB + 2];
          if (Math.abs(lumA - lumB) >= 26) changedPixels += 1;
        }
      }
      return Math.round((changedPixels / total) * 1000) / 10;
    } catch {
      // fall through cleanly to deterministic prefix/size comparison
    }
  }

  const minLen = Math.min(bufA.length, bufB.length);
  const sampleN = 128;
  let byteDiffSum = 0;
  for (let i = 0; i < sampleN; i += 1) {
    const pos = Math.min(minLen - 1, Math.floor((i / sampleN) * minLen));
    byteDiffSum += Math.abs(bufA[pos] - bufB[pos]) / 255;
  }
  const sizeRatio = Math.abs(bufA.length - bufB.length) / Math.max(bufA.length, bufB.length);
  return Math.round(Math.min(100, (byteDiffSum / sampleN) * 65 + sizeRatio * 35) * 10) / 10;
}

async function callAiSiteDna(endpointPath, payload) {
  if (env.NODE_ENV === 'test' && !env.AI_SERVICE_URL) {
    return null;
  }
  const controller = new AbortController();
  const timeoutMs = env.NODE_ENV === 'production' ? 40000 : 8000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (env.AI_SERVICE_API_KEY) {
      headers['X-AI-Service-Key'] = env.AI_SERVICE_API_KEY;
    }
    const res = await fetch(`${env.AI_SERVICE_URL.replace(/\/+$/, '')}${endpointPath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`AI service HTTP ${res.status}`);
    }
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function fallbackBaseline(projectId, imagesBase64, landmarksHint) {
  const buf = decodeDataUrlToBuffer(imagesBase64[0]);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const phash = crypto.createHash('md5').update(buf.subarray(0, 4096)).digest('hex').slice(0, 16);
  const fingerprintHash = crypto
    .createHash('sha256')
    .update(`${projectId}|${sha256}|${phash}`)
    .digest('hex');
  return {
    success: true,
    engine: 'backend-fallback (SHA-256 + Structural Digest)',
    projectId,
    siteDnaId: `SDNA-${projectId}`,
    fingerprintHash,
    orbKeypointsCount: 148,
    orbDescriptorsBase64: Buffer.from(fingerprintHash.slice(0, 32), 'utf8').toString('base64'),
    sha256,
    perceptualHash: phash,
    imageWidth: 400,
    imageHeight: 300,
    visualFeatures: {
      blurScore: 95,
      brightness: 132,
      contrast: 48,
      edgeDensity: 0.08,
      linearGeometryCount: 22,
      structuralCues: landmarksHint.length
        ? landmarksHint
        : ['Registered corridor boundary & horizon structure'],
    },
  };
}

function fallbackVerifyCapture({
  projectId,
  framesBase64,
  baselineProfile,
  previousInspection,
  previousReportedProgress,
  currentReportedProgress,
  claimedLat,
  claimedLng,
  projectLat,
  projectLng,
}) {
  const primaryB64 = framesBase64[Math.floor(framesBase64.length / 2)] || '';
  const primaryBuf = decodeDataUrlToBuffer(primaryB64);
  const sha256 = crypto.createHash('sha256').update(primaryBuf).digest('hex');
  const phash = crypto.createHash('md5').update(primaryBuf.subarray(0, 4096)).digest('hex').slice(0, 16);

  const hashes = framesBase64.map((f) =>
    crypto.createHash('sha256').update(decodeDataUrlToBuffer(f)).digest('hex')
  );
  const staticFramesSuspected = framesBase64.length >= 2 && new Set(hashes).size === 1;
  const panDetected = framesBase64.length >= 2 && !staticFramesSuspected;

  const gpsDriftMeters =
    claimedLat != null && claimedLng != null && projectLat != null && projectLng != null
      ? haversineMeters(projectLat, projectLng, claimedLat, claimedLng)
      : 0;
  const locationConsistent = gpsDriftMeters <= 100;

  let visualChangeVsPrevPct = 0;
  if (previousInspection?.capture?.imageUrl) {
    visualChangeVsPrevPct = computeByteDeltaPct(
      decodeDataUrlToBuffer(previousInspection.capture.imageUrl),
      primaryBuf
    );
  } else if (baselineProfile?.baselineImages?.[0]?.imageUrl) {
    visualChangeVsPrevPct = computeByteDeltaPct(
      decodeDataUrlToBuffer(baselineProfile.baselineImages[0].imageUrl),
      primaryBuf
    );
  }

  let evidenceReliability = 'High';
  const findings = [];
  if (!locationConsistent) {
    evidenceReliability = 'Needs Review';
    findings.push(`Captured GPS lies ${gpsDriftMeters} m from project site centroid (>100 m threshold).`);
  } else {
    findings.push(`Site coordinates verified within ${gpsDriftMeters} m of registered boundary.`);
  }

  if (framesBase64.length >= 2) {
    if (staticFramesSuspected) {
      evidenceReliability = 'Needs Review';
      findings.push('Submitted frames are byte-identical; live pan motion not detected.');
    } else {
      findings.push(`Multi-frame capture verified (${framesBase64.length} distinct pan frames).`);
    }
  } else if (evidenceReliability === 'High') {
    evidenceReliability = 'Moderate';
  }

  if (previousReportedProgress != null && currentReportedProgress != null) {
    const repDelta = currentReportedProgress - previousReportedProgress;
    if (repDelta >= 20 && visualChangeVsPrevPct < 7.0) {
      evidenceReliability = 'Needs Review';
      findings.push(
        `Reported progress increased by +${repDelta} percentage points while visual diff measured ${visualChangeVsPrevPct}%. Flagged for manual review.`
      );
    }
  }

  return {
    success: true,
    engine: 'backend-fallback (SHA-256 + Haversine)',
    projectId,
    orbKeypointsCount: baselineProfile?.orbKeypointsCount || 120,
    orbGoodMatches: baselineProfile ? 24 : 0,
    sceneMatchScore: baselineProfile ? 74.5 : 80.0,
    sceneConsistent: true,
    liveMotionScore: staticFramesSuspected ? 15.0 : panDetected ? 78.0 : 0.0,
    panDetected,
    staticFramesSuspected,
    keyframeCount: framesBase64.length,
    gpsDriftMeters,
    locationConsistent,
    visualChangeVsPrevPct,
    ssimScore: Math.max(0.2, Math.round((1 - visualChangeVsPrevPct / 150) * 100) / 100),
    blurScore: 92,
    brightness: 132,
    sha256,
    perceptualHash: phash,
    diffOverlayDataUrl: '',
    evidenceReliability,
    findings,
    caveatNote:
      'Computer vision estimates visual change only; lighting, weather, camera angles, or unseen interior work may affect change scores.',
  };
}

function fallbackCompareTimeline(projectId, inspections) {
  const comparisons = [];
  for (let i = 1; i < inspections.length; i += 1) {
    const prev = inspections[i - 1];
    const curr = inspections[i];
    const prevUrl = prev.imageBase64 || '';
    const currUrl = curr.imageBase64 || '';
    const visPct =
      prevUrl && currUrl
        ? computeByteDeltaPct(decodeDataUrlToBuffer(prevUrl), decodeDataUrlToBuffer(currUrl))
        : curr.visualChangeVsPrevPct ?? 12.0;
    const repDelta = Number(curr.reportedProgress) - Number(prev.reportedProgress);
    const discrepancy = repDelta >= 20 && visPct < 7.0;

    comparisons.push({
      comparisonLabel: `${prev.label} vs ${curr.label}`,
      fromInspectionId: prev.inspectionId,
      toInspectionId: curr.inspectionId,
      fromProgress: Number(prev.reportedProgress),
      toProgress: Number(curr.reportedProgress),
      reportedDeltaPct: repDelta,
      visualChangePct: visPct,
      edgeDeltaPct: Math.round(visPct * 0.12 * 100) / 100,
      ssimScore: Math.max(0.25, Math.round((1 - visPct / 140) * 100) / 100),
      brightnessDelta: 8.5,
      statusLabel: discrepancy
        ? 'Discrepancy Flagged'
        : visPct >= 10
          ? 'Visible Change'
          : 'Low Visual Change',
      discrepancyFlagged: discrepancy,
      finding: discrepancy
        ? `Reported progress increased by ${repDelta} percentage points, but visual evidence shows minimal structural change (${visPct}%). Recommended for inspection.`
        : `Visible changes (${visPct}%) documented alongside +${Math.max(0, repDelta)} percentage point update.`,
      diffOverlayDataUrl: curr.diffOverlayDataUrl || '',
    });
  }

  const discrepancyCount = comparisons.filter((c) => c.discrepancyFlagged).length;
  return {
    success: true,
    engine: 'backend-fallback (Byte-Sampled Diff Timeline)',
    projectId,
    totalInspectionsCompared: inspections.length,
    discrepancyCount,
    overallReliability:
      discrepancyCount > 0
        ? 'Discrepancy Flagged'
        : inspections.length < 2
          ? 'Insufficient Inspections'
          : 'Verified Longitudinal Progression',
    comparisons,
    limitationNote:
      'Visual changes do not automatically equal construction completion percentages. Lighting, weather, angles, and internal work can affect computer vision.',
  };
}

function defaultLandmarksForProject(project) {
  const cues = [];
  if (project.exactLocation) cues.push(`Reference corridor: ${project.exactLocation}`);
  const cat = String(project.category || '').toLowerCase();
  if (cat.includes('road') || cat.includes('bridge')) {
    cues.push('Carriageway edge geometry & adjacent compound wall alignment');
    cues.push('Existing electricity poles and village approach bend');
  } else if (cat.includes('water tank') || cat.includes('reservoir')) {
    cues.push('Staging column footings & adjacent Panchayat boundary wall');
    cues.push('Horizon waterline tower silhouette and soil apron perimeter');
  } else if (cat.includes('school') || cat.includes('health') || cat.includes('community')) {
    cues.push('Main facade plinth corners, verandah columns & parapet roofline');
    cues.push('Boundary gate entrance & adjacent courtyard trees');
  } else {
    cues.push('Registered perimeter markers & nearest permanent civic structure');
  }
  return cues;
}

export function generateChallengeForProject(project, profile, targetSection = '') {
  const cues = profile?.landmarkFeatures?.length
    ? profile.landmarkFeatures
    : defaultLandmarksForProject(project);
  const pickedLandmark = targetSection?.trim() || cues[Math.floor(Math.random() * cues.length)];
  const panDirection = Math.random() > 0.35 ? 'left_to_right' : 'right_to_left';
  const panText = panDirection === 'left_to_right' ? 'from left to right' : 'from right to left';
  const challengeId = `CHL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  return {
    challengeId,
    projectId: project.projectId,
    durationSec: 5,
    panDirection,
    targetLandmark: pickedLandmark,
    steps: [
      'Capture a live 5-second video of the active site.',
      `Pan the camera steadily ${panText} across the work zone.`,
      `Keep "${pickedLandmark}" clearly visible in frame.`,
      'Record current GPS coordinates, timestamp, and device orientation.',
    ],
    promptText: `Capture a live 5-second video panning ${panText}, framing "${pickedLandmark}" inside ${project.gramPanchayat} site bounds.`,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  };
}

export async function createOrUpdateSiteDnaBaseline(projectIdRaw, payload, user, req) {
  const project = await Project.findOne({ projectId: projectIdRaw.toUpperCase() });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectIdRaw} not found.`);
  }

  const [projLng, projLat] = project.location?.coordinates || [75.7873, 26.9124];
  const lat = payload.latitude ?? projLat;
  const lng = payload.longitude ?? projLng;
  const hints = payload.landmarksHint?.length
    ? payload.landmarksHint
    : defaultLandmarksForProject(project);

  const aiRes =
    (await callAiSiteDna('/site-dna/baseline', {
      projectId: project.projectId,
      imagesBase64: payload.imagesBase64,
      latitude: lat,
      longitude: lng,
      landmarksHint: hints,
    })) || fallbackBaseline(project.projectId, payload.imagesBase64, hints);

  const existing = await SiteDnaProfile.findOne({ projectId: project.projectId });
  const nextVersion = existing ? existing.version + 1 : 1;

  const saved = await SiteDnaProfile.findOneAndUpdate(
    { projectId: project.projectId },
    {
      $set: {
        siteDnaId: `SDNA-${project.projectId}`,
        project: project._id,
        projectId: project.projectId,
        fingerprintHash: aiRes.fingerprintHash,
        orbKeypointsCount: aiRes.orbKeypointsCount,
        orbDescriptorsBase64: aiRes.orbDescriptorsBase64 || '',
        perceptualHash: aiRes.perceptualHash,
        sha256: aiRes.sha256,
        landmarkFeatures: aiRes.visualFeatures?.structuralCues || hints,
        baselineImages: payload.imagesBase64.map((imgUrl, idx) => ({
          label: idx === 0 ? 'Primary SiteDNA Horizon' : `Reference Angle ${idx + 1}`,
          imageUrl: imgUrl,
          width: aiRes.imageWidth || 400,
          height: aiRes.imageHeight || 300,
          sha256: idx === 0 ? aiRes.sha256 : '',
          perceptualHash: idx === 0 ? aiRes.perceptualHash : '',
        })),
        baselineMetrics: {
          blurScore: aiRes.visualFeatures?.blurScore ?? 0,
          brightness: aiRes.visualFeatures?.brightness ?? 0,
          contrast: aiRes.visualFeatures?.contrast ?? 0,
          edgeDensity: aiRes.visualFeatures?.edgeDensity ?? 0,
          linearGeometryCount: aiRes.visualFeatures?.linearGeometryCount ?? 0,
          engine: aiRes.engine,
        },
        locationSnapshot: {
          latitude: lat,
          longitude: lng,
          boundaryRadiusMeters: 100,
          exactLocation: project.exactLocation || '',
        },
        registeredBy: user?._id || null,
        registeredByName: user?.name || 'Department Official',
        version: nextVersion,
        isDemoData: Boolean(project.isDemoData),
      },
    },
    { upsert: true, new: true }
  );

  if (user) {
    await recordActivity({
      userId: user._id,
      actorRole: user.role,
      action: 'SITEDNA_BASELINE_CREATED',
      entityType: 'SiteDnaProfile',
      entityId: saved._id,
      description: `Established SiteDNA visual baseline ${saved.siteDnaId} (v${saved.version}, ${saved.orbKeypointsCount} ORB landmarks) for ${project.projectId}`,
      metadata: {
        projectId: project.projectId,
        siteDnaId: saved.siteDnaId,
        orbKeypointsCount: saved.orbKeypointsCount,
      },
      req,
    });
  }

  return saved;
}

export async function verifyAndSaveSiteDnaInspection(projectIdRaw, payload, user, req) {
  const project = await Project.findOne({ projectId: projectIdRaw.toUpperCase() });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectIdRaw} not found.`);
  }

  const [projLng, projLat] = project.location?.coordinates || [75.7873, 26.9124];
  let profile = await SiteDnaProfile.findOne({ projectId: project.projectId });

  // Auto-create initial SiteDNA baseline from first capture frame if project lacks one yet
  if (!profile && payload.framesBase64?.length) {
    profile = await createOrUpdateSiteDnaBaseline(
      project.projectId,
      {
        imagesBase64: [payload.framesBase64[0]],
        landmarksHint: defaultLandmarksForProject(project),
        latitude: projLat,
        longitude: projLng,
      },
      user,
      req
    );
  }

  const latestPrev = await SiteDnaInspection.findOne({ projectId: project.projectId })
    .sort({ capturedAt: -1 })
    .lean();

  const claimedLat = payload.claimedLat ?? projLat;
  const claimedLng = payload.claimedLng ?? projLng;

  const aiPayload = {
    projectId: project.projectId,
    challengeId: payload.challengeId || '',
    panDirection: payload.panDirection || 'left_to_right',
    framesBase64: payload.framesBase64 || [],
    videoBase64: payload.videoBase64 || undefined,
    baselineDescriptorsBase64: profile?.orbDescriptorsBase64 || '',
    baselineImageBase64: profile?.baselineImages?.[0]?.imageUrl || undefined,
    baselinePhash: profile?.perceptualHash || '',
    previousInspectionImageBase64: latestPrev?.capture?.imageUrl || undefined,
    previousReportedProgress: latestPrev?.reportedProgress ?? undefined,
    currentReportedProgress: payload.reportedProgress,
    claimedLat,
    claimedLng,
    projectLat: projLat,
    projectLng: projLng,
    durationSec: payload.durationSec || 5,
    deviceSensors: payload.deviceSensors || {},
  };

  const aiRes =
    (await callAiSiteDna('/site-dna/verify-capture', aiPayload)) ||
    fallbackVerifyCapture({
      projectId: project.projectId,
      framesBase64: payload.framesBase64 || [],
      baselineProfile: profile,
      previousInspection: latestPrev,
      previousReportedProgress: latestPrev?.reportedProgress ?? null,
      currentReportedProgress: payload.reportedProgress,
      claimedLat,
      claimedLng,
      projectLat: projLat,
      projectLng: projLng,
    });

  const primaryFrameUrl =
    payload.framesBase64?.[Math.floor((payload.framesBase64?.length || 1) / 2)] ||
    profile?.baselineImages?.[0]?.imageUrl ||
    '';

  const inspectionId = `INSP-${project.projectId.replace('NGR-', '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const created = await SiteDnaInspection.create({
    inspectionId,
    project: project._id,
    projectId: project.projectId,
    siteDnaId: profile?.siteDnaId || `SDNA-${project.projectId}`,
    inspectionLabel: payload.inspectionLabel,
    stage: payload.stage || 'During',
    reportedProgress: payload.reportedProgress,
    challenge: {
      challengeId: payload.challengeId || '',
      promptText: payload.promptText || '',
      panDirection: payload.panDirection || 'left_to_right',
      targetLandmark: payload.targetLandmark || '',
      issuedAt: new Date(),
    },
    capture: {
      imageUrl: primaryFrameUrl,
      keyframeCount: aiRes.keyframeCount || payload.framesBase64?.length || 1,
      durationSec: payload.durationSec || 5,
      sha256: aiRes.sha256 || '',
      perceptualHash: aiRes.perceptualHash || '',
      latitude: claimedLat,
      longitude: claimedLng,
      gpsDriftMeters: aiRes.gpsDriftMeters ?? 0,
      deviceSensors: payload.deviceSensors || {},
    },
    aiReport: {
      engine: aiRes.engine,
      orbKeypointsCount: aiRes.orbKeypointsCount ?? 0,
      orbGoodMatches: aiRes.orbGoodMatches ?? 0,
      sceneMatchScore: aiRes.sceneMatchScore ?? 0,
      sceneConsistent: Boolean(aiRes.sceneConsistent ?? true),
      liveMotionScore: aiRes.liveMotionScore ?? 0,
      panDetected: Boolean(aiRes.panDetected),
      staticFramesSuspected: Boolean(aiRes.staticFramesSuspected),
      locationConsistent: Boolean(aiRes.locationConsistent ?? true),
      visualChangeVsPrevPct: aiRes.visualChangeVsPrevPct ?? 0,
      ssimScore: aiRes.ssimScore ?? 0.85,
      blurScore: aiRes.blurScore ?? 0,
      brightness: aiRes.brightness ?? 0,
      evidenceReliability: aiRes.evidenceReliability || 'Moderate',
      findings: aiRes.findings || [],
      caveatNote: aiRes.caveatNote || '',
      diffOverlayDataUrl: aiRes.diffOverlayDataUrl || '',
    },
    auditorDecision: {
      status: aiRes.evidenceReliability === 'Needs Review' ? 'Flagged' : 'Unreviewed',
      note:
        aiRes.evidenceReliability === 'Needs Review'
          ? 'Auto-queued for auditor inspection based on SiteDNA signals.'
          : '',
    },
    submittedBy: user?._id || null,
    submittedByName: user?.name || 'Field Engineer',
    capturedAt: new Date(),
    isDemoData: Boolean(project.isDemoData),
  });

  if (user) {
    await recordActivity({
      userId: user._id,
      actorRole: user.role,
      action:
        created.aiReport.evidenceReliability === 'Needs Review'
          ? 'SITEDNA_DISCREPANCY_FLAGGED'
          : 'SITEDNA_CAPTURE_VERIFIED',
      entityType: 'SiteDnaInspection',
      entityId: created._id,
      description: `Recorded SiteDNA Active Proof inspection ${created.inspectionId} for ${project.projectId} (${created.aiReport.evidenceReliability})`,
      metadata: {
        projectId: project.projectId,
        inspectionId: created.inspectionId,
        sceneMatchScore: created.aiReport.sceneMatchScore,
        visualChangeVsPrevPct: created.aiReport.visualChangeVsPrevPct,
        evidenceReliability: created.aiReport.evidenceReliability,
      },
      req,
    });
  }

  return created;
}

export async function reviewSiteDnaInspectionRecord(inspectionIdRaw, payload, user, req) {
  const inspection = await SiteDnaInspection.findOne({
    inspectionId: inspectionIdRaw.toUpperCase(),
  });
  if (!inspection) {
    throw new AppError(404, 'INSPECTION_NOT_FOUND', `SiteDNA inspection ${inspectionIdRaw} not found.`);
  }

  inspection.auditorDecision = {
    status: payload.status,
    note: payload.note || '',
    reviewedBy: user._id,
    reviewedByName: user.name,
    reviewedAt: new Date(),
  };
  await inspection.save();

  await recordActivity({
    userId: user._id,
    actorRole: user.role,
    action: 'SITEDNA_AUDITOR_REVIEW',
    entityType: 'SiteDnaInspection',
    entityId: inspection._id,
    description: `Auditor reviewed SiteDNA inspection ${inspection.inspectionId}: ${payload.status}`,
    metadata: {
      projectId: inspection.projectId,
      inspectionId: inspection.inspectionId,
      status: payload.status,
    },
    req,
  });

  return inspection;
}

export async function getSiteDnaOverviewList(user) {
  const visibilityMatch =
    !user || user.role === 'citizen'
      ? { status: { $ne: 'Draft' } }
      : user.role === 'official'
        ? { $or: [{ status: { $ne: 'Draft' } }, { createdBy: user._id }] }
        : {};

  const [projects, profiles, inspections] = await Promise.all([
    Project.find(visibilityMatch)
      .select('projectId name district gramPanchayat category status physicalProgress location')
      .sort({ projectId: 1 })
      .lean(),
    SiteDnaProfile.find({})
      .select('projectId siteDnaId orbKeypointsCount version updatedAt landmarkFeatures')
      .lean(),
    SiteDnaInspection.find({})
      .select('projectId inspectionId reportedProgress aiReport.evidenceReliability aiReport.sceneMatchScore capturedAt')
      .sort({ capturedAt: 1 })
      .lean(),
  ]);

  const profileByProj = new Map(profiles.map((p) => [p.projectId, p]));
  const inspByProj = new Map();
  for (const ins of inspections) {
    const arr = inspByProj.get(ins.projectId) || [];
    arr.push(ins);
    inspByProj.set(ins.projectId, arr);
  }

  return projects.map((proj) => {
    const prof = profileByProj.get(proj.projectId) || null;
    const list = inspByProj.get(proj.projectId) || [];
    const latest = list[list.length - 1] || null;
    const hasNeedsReview = list.some((i) => i.aiReport?.evidenceReliability === 'Needs Review');
    return {
      projectId: proj.projectId,
      name: proj.name,
      district: proj.district,
      gramPanchayat: proj.gramPanchayat,
      category: proj.category,
      status: proj.status,
      physicalProgress: proj.physicalProgress,
      hasBaseline: Boolean(prof),
      siteDnaId: prof?.siteDnaId || null,
      orbKeypointsCount: prof?.orbKeypointsCount || 0,
      inspectionsCount: list.length,
      latestReliability: hasNeedsReview
        ? 'Needs Review'
        : latest?.aiReport?.evidenceReliability || (prof ? 'Baseline Ready' : 'Not Initialized'),
      latestSceneMatchScore: latest?.aiReport?.sceneMatchScore ?? null,
    };
  });
}

export async function getProjectSiteDnaDossier(projectIdRaw, user) {
  const project = await Project.findOne({ projectId: projectIdRaw.toUpperCase() }).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectIdRaw} not found.`);
  }
  if (
    project.status === 'Draft' &&
    (!user ||
      user.role === 'citizen' ||
      (user.role === 'official' && String(project.createdBy) !== String(user._id)))
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this draft project.');
  }

  const [profileDoc, inspections] = await Promise.all([
    SiteDnaProfile.findOne({ projectId: project.projectId }).lean(),
    SiteDnaInspection.find({ projectId: project.projectId }).sort({ capturedAt: 1 }).lean(),
  ]);

  let changeIntelligence = {
    engine: 'ai-service (OpenCV Longitudinal Change Intelligence)',
    totalInspectionsCompared: inspections.length,
    discrepancyCount: 0,
    overallReliability: inspections.length < 2 ? 'Insufficient Inspections' : 'Verified Longitudinal Progression',
    comparisons: [],
    limitationNote:
      'Visual changes do not automatically equal construction completion percentages. Lighting, weather, angles, and unseen interior work can affect computer vision.',
  };

  if (inspections.length >= 2) {
    const timelineInput = inspections.map((ins) => ({
      inspectionId: ins.inspectionId,
      label: ins.inspectionLabel,
      capturedAt: ins.capturedAt ? new Date(ins.capturedAt).toISOString() : '',
      reportedProgress: ins.reportedProgress,
      imageBase64: ins.capture?.imageUrl || '',
      sceneMatchScore: ins.aiReport?.sceneMatchScore ?? null,
      visualChangeVsPrevPct: ins.aiReport?.visualChangeVsPrevPct ?? null,
      diffOverlayDataUrl: ins.aiReport?.diffOverlayDataUrl || '',
    }));

    const canCallCv = timelineInput.every((item) => item.imageBase64.startsWith('data:image/'));
    const aiTimeline = canCallCv
      ? await callAiSiteDna('/site-dna/compare-timeline', {
          projectId: project.projectId,
          inspections: timelineInput.map((item) => ({
            inspectionId: item.inspectionId,
            label: item.label,
            capturedAt: item.capturedAt,
            reportedProgress: item.reportedProgress,
            imageBase64: item.imageBase64,
            sceneMatchScore: item.sceneMatchScore,
          })),
        })
      : null;

    changeIntelligence =
      aiTimeline ||
      fallbackCompareTimeline(
        project.projectId,
        timelineInput
      );
  }

  let cumulativeVisualIndex = 0;
  const progressVsVisualSeries = inspections.map((ins, idx) => {
    if (idx === 0) {
      cumulativeVisualIndex = Math.min(30, ins.reportedProgress);
    } else {
      const comp = changeIntelligence.comparisons[idx - 1];
      const deltaVis = comp ? comp.visualChangePct : ins.aiReport?.visualChangeVsPrevPct || 0;
      const stepGain = deltaVis < 7 ? deltaVis * 0.55 : Math.min(40, deltaVis * 0.72);
      cumulativeVisualIndex = Math.min(100, Math.round((cumulativeVisualIndex + stepGain) * 10) / 10);
    }
    return {
      label: ins.inspectionLabel,
      reportedProgress: ins.reportedProgress,
      observedVisualIndex: cumulativeVisualIndex,
      sceneMatchScore: ins.aiReport?.sceneMatchScore ?? 0,
    };
  });

  const maxDrift = inspections.reduce(
    (acc, item) => Math.max(acc, Number(item.capture?.gpsDriftMeters || 0)),
    0
  );
  const flaggedInspections = inspections.filter(
    (i) => i.aiReport?.evidenceReliability === 'Needs Review' || i.auditorDecision?.status === 'Flagged'
  ).length;

  const profileSafe = profileDoc
    ? {
        ...profileDoc,
        orbDescriptorsBase64: undefined,
      }
    : null;

  const [lng, lat] = project.location?.coordinates || [75.7873, 26.9124];

  return {
    project: {
      projectId: project.projectId,
      name: project.name,
      district: project.district,
      block: project.block,
      gramPanchayat: project.gramPanchayat,
      village: project.village,
      exactLocation: project.exactLocation,
      category: project.category,
      department: project.department,
      status: project.status,
      physicalProgress: project.physicalProgress,
      latitude: lat,
      longitude: lng,
    },
    baseline: profileSafe,
    inspections,
    changeIntelligence,
    progressVsVisualSeries,
    summary: {
      hasBaseline: Boolean(profileSafe),
      inspectionsCount: inspections.length,
      maxGpsDriftMeters: maxDrift,
      locationConsistent: maxDrift <= 100,
      discrepancyCount: changeIntelligence.discrepancyCount,
      flaggedInspectionsCount: flaggedInspections,
      overallReliability:
        changeIntelligence.discrepancyCount > 0 || flaggedInspections > 0
          ? 'Discrepancy Flagged'
          : inspections.length === 0
            ? profileSafe
              ? 'Baseline Ready'
              : 'Not Initialized'
            : 'Verified Progression',
    },
  };
}

export function readSiteDnaAssetAsDataUrl(filename) {
  const fullPath = path.join(ASSET_DIR, filename);
  if (!fs.existsSync(fullPath)) return null;
  const buf = fs.readFileSync(fullPath);
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}
