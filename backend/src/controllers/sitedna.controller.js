import { Project } from '../models/Project.js';
import { SiteDnaProfile } from '../models/SiteDnaProfile.js';
import {
  createOrUpdateSiteDnaBaseline,
  generateChallengeForProject,
  getProjectSiteDnaDossier,
  getSiteDnaOverviewList,
  reviewSiteDnaInspectionRecord,
  verifyAndSaveSiteDnaInspection,
} from '../services/sitedna.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listSiteDnaOverview = asyncHandler(async (req, res) => {
  const items = await getSiteDnaOverviewList(req.user || null);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'SiteDNA portfolio overview loaded',
    data: { projects: items },
  });
});

export const getProjectSiteDna = asyncHandler(async (req, res) => {
  const { projectId } = req.validated.params;
  const dossier = await getProjectSiteDnaDossier(projectId, req.user || null);
  return sendSuccess(res, {
    statusCode: 200,
    message: `SiteDNA dashboard dossier loaded for ${projectId.toUpperCase()}`,
    data: dossier,
  });
});

export const registerSiteDnaBaseline = asyncHandler(async (req, res) => {
  const { projectId } = req.validated.params;
  const profile = await createOrUpdateSiteDnaBaseline(
    projectId,
    req.validated.body,
    req.user,
    req
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: `SiteDNA baseline ${profile.siteDnaId} (v${profile.version}) registered`,
    data: {
      baseline: {
        ...profile.toObject(),
        orbDescriptorsBase64: undefined,
      },
    },
  });
});

export const createCaptureChallenge = asyncHandler(async (req, res) => {
  const { projectId } = req.validated.params;
  const project = await Project.findOne({ projectId: projectId.toUpperCase() }).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} not found.`);
  }
  const profile = await SiteDnaProfile.findOne({ projectId: project.projectId }).lean();
  const challenge = generateChallengeForProject(
    project,
    profile,
    req.validated.body?.targetSection || ''
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: `Active Proof Capture challenge ${challenge.challengeId} generated`,
    data: { challenge },
  });
});

export const submitSiteDnaInspection = asyncHandler(async (req, res) => {
  const { projectId } = req.validated.params;
  const created = await verifyAndSaveSiteDnaInspection(
    projectId,
    req.validated.body,
    req.user,
    req
  );

  return sendSuccess(res, {
    statusCode: 201,
    message:
      created.aiReport.evidenceReliability === 'Needs Review'
        ? `Inspection ${created.inspectionId} flagged for audit review`
        : `Inspection ${created.inspectionId} verified (${created.aiReport.evidenceReliability})`,
    data: { inspection: created },
  });
});

export const reviewSiteDnaInspection = asyncHandler(async (req, res) => {
  const { inspectionId } = req.validated.params;
  const updated = await reviewSiteDnaInspectionRecord(
    inspectionId,
    req.validated.body,
    req.user,
    req
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: `SiteDNA inspection ${updated.inspectionId} marked ${updated.auditorDecision.status}`,
    data: { inspection: updated },
  });
});
