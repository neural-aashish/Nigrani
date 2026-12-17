import { AuditAction } from '../models/AuditAction.js';
import { Complaint } from '../models/Complaint.js';
import { generateNextPrefixedId } from '../models/Counter.js';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Project } from '../models/Project.js';
import { recordActivity } from '../services/activityLog.service.js';
import { canTransitionStatus } from '../services/projectLifecycle.service.js';
import { computeProjectRiskProfile } from '../services/projectRisk.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAuditActions = asyncHandler(async (req, res) => {
  const { projectId, status, actionType } = req.query;
  const filter = {};
  if (projectId) filter.projectId = String(projectId).trim().toUpperCase();
  if (status) filter.status = String(status).trim();
  if (actionType) filter.actionType = String(actionType).trim();

  const actions = await AuditAction.find(filter)
    .sort({ createdAt: -1 })
    .limit(80)
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Audit investigation actions retrieved',
    data: { actions },
  });
});

export const createAuditAction = asyncHandler(async (req, res) => {
  const { projectId, actionType, summary, details, dueDate, flagProject } = req.body;
  const project = await Project.findOne({ projectId: projectId.toUpperCase() });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} was not found.`);
  }

  const [evidenceList, complaintsList, existingActions] = await Promise.all([
    GeoEvidence.find({ projectId: project.projectId }).lean(),
    Complaint.find({ projectId: project.projectId }).lean(),
    AuditAction.find({ projectId: project.projectId }).lean(),
  ]);

  const riskProfile = computeProjectRiskProfile(
    project.toObject(),
    evidenceList,
    complaintsList,
    existingActions
  );

  const initialStatus =
    actionType === 'Clarification Requested'
      ? 'Awaiting Official Response'
      : actionType === 'Cleared After Review'
        ? 'Resolved'
        : 'Open';

  const actionId = await generateNextPrefixedId('ACT');
  const created = await AuditAction.create({
    actionId,
    project: project._id,
    projectId: project.projectId,
    actionType,
    status: initialStatus,
    riskScoreSnapshot: riskProfile.riskScore,
    summary,
    details,
    dueDate: dueDate || null,
    requestedBy: req.user._id,
    requestedByName: req.user.name,
    requestedByRole: req.user.role,
    ...(initialStatus === 'Resolved'
      ? { resolutionOutcome: summary, closedAt: new Date() }
      : {}),
    isDemoData: Boolean(project.isDemoData),
  });

  if (
    (flagProject || actionType === 'Flagged for Investigation') &&
    project.status !== 'Flagged for Review'
  ) {
    const check = canTransitionStatus(project.status, 'Flagged for Review', req.user.role);
    if (check.allowed) {
      const fromStatus = project.status;
      project.status = 'Flagged for Review';
      project.statusHistory.push({
        fromStatus,
        toStatus: 'Flagged for Review',
        changedBy: req.user._id,
        changedByRole: req.user.role,
        reason: `${actionId}: ${summary}`,
        physicalProgressAtChange: project.physicalProgress,
        changedAt: new Date(),
      });
      project.updatedBy = req.user._id;
      await project.save();
    }
  }

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'AUDIT_ACTION_RECORDED',
    entityType: 'Project',
    entityId: project._id,
    description: `${actionType} (${actionId}) on ${project.projectId}: ${summary}`,
    metadata: {
      actionId,
      projectId: project.projectId,
      actionType,
      riskScoreSnapshot: riskProfile.riskScore,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `${actionType} (${actionId}) recorded on ${project.projectId}.`,
    data: { action: created, projectStatus: project.status },
  });
});

export const respondToAuditAction = asyncHandler(async (req, res) => {
  const action = await AuditAction.findOne({ actionId: req.params.actionId.toUpperCase() });
  if (!action) {
    throw new AppError(404, 'AUDIT_ACTION_NOT_FOUND', 'Audit action record not found.');
  }

  action.officialResponse = req.body.officialResponse;
  action.officialDocumentRef = req.body.officialDocumentRef || '';
  action.respondedBy = req.user._id;
  action.respondedByName = req.user.name;
  action.respondedAt = new Date();
  action.status = 'Official Responded';
  await action.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'AUDIT_CLARIFICATION_RESPONDED',
    entityType: 'Project',
    entityId: action.project,
    description: `Official responded to ${action.actionId} on ${action.projectId}`,
    metadata: { actionId: action.actionId, projectId: action.projectId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Clarification submitted for ${action.actionId}.`,
    data: { action },
  });
});

export const resolveAuditAction = asyncHandler(async (req, res) => {
  const action = await AuditAction.findOne({ actionId: req.params.actionId.toUpperCase() });
  if (!action) {
    throw new AppError(404, 'AUDIT_ACTION_NOT_FOUND', 'Audit action record not found.');
  }

  action.resolutionOutcome = req.body.resolutionOutcome;
  action.status = 'Resolved';
  action.closedAt = new Date();
  await action.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'AUDIT_ACTION_RESOLVED',
    entityType: 'Project',
    entityId: action.project,
    description: `Resolved audit action ${action.actionId} on ${action.projectId}`,
    metadata: { actionId: action.actionId, projectId: action.projectId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Audit action ${action.actionId} marked Resolved.`,
    data: { action },
  });
});
