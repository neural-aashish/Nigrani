import mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog.js';
import { AuditAction } from '../models/AuditAction.js';
import { Budget } from '../models/Budget.js';
import { Complaint } from '../models/Complaint.js';
import { Contractor } from '../models/Contractor.js';
import { generateNextProjectId } from '../models/Counter.js';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Panchayat } from '../models/Panchayat.js';
import { PROJECT_CATEGORIES, PROJECT_STATUSES, Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { recordActivity } from '../services/activityLog.service.js';
import {
  STATUS_TRANSITIONS,
  canTransitionStatus,
  computeProjectMetrics,
  getAllowedNextStatuses,
} from '../services/projectLifecycle.service.js';
import { computeProjectRiskProfile } from '../services/projectRisk.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function findProjectByIdentifier(idOrCode) {
  const trimmed = String(idOrCode || '').trim();
  if (!trimmed) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  let project = null;
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    project = await Project.findById(trimmed);
  }
  if (!project) {
    project = await Project.findOne({ projectId: trimmed.toUpperCase() });
  }
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  return project;
}

function assertProjectVisible(project, user) {
  if (project.status !== 'Draft') {
    return;
  }
  if (!user) {
    throw new AppError(403, 'PROJECT_NOT_PUBLIC', 'Draft projects are not publicly accessible');
  }
  if (user.role === 'admin' || user.role === 'auditor') {
    return;
  }
  if (user.role === 'official' && project.createdBy?.toString() === user._id.toString()) {
    return;
  }
  throw new AppError(403, 'PROJECT_NOT_PUBLIC', 'You are not authorized to view this draft project');
}

function assertProjectEditable(project, user) {
  if (user.role === 'admin') {
    if (project.status === 'Closed') {
      throw new AppError(400, 'PROJECT_CLOSED', 'Closed projects cannot be edited directly');
    }
    return;
  }

  if (user.role === 'official') {
    if (project.createdBy?.toString() !== user._id.toString()) {
      throw new AppError(403, 'FORBIDDEN', 'Officials can only update projects they registered');
    }
    if (project.status === 'Completed' || project.status === 'Closed') {
      throw new AppError(400, 'PROJECT_LOCKED', `${project.status} projects cannot be edited by an official`);
    }
    return;
  }

  throw new AppError(403, 'FORBIDDEN', 'Not authorized to modify this project');
}

export const getProjectMeta = asyncHandler(async (req, res) => {
  const visibilityMatch =
    !req.user || req.user.role === 'citizen'
      ? { status: { $ne: 'Draft' } }
      : req.user.role === 'official'
        ? { $or: [{ status: { $ne: 'Draft' } }, { createdBy: req.user._id }] }
        : {};

  const [districts, gramPanchayats, blocks, auditors] = await Promise.all([
    Project.distinct('district', visibilityMatch),
    Project.distinct('gramPanchayat', visibilityMatch),
    Project.distinct('block', visibilityMatch),
    req.user?.role === 'admin'
      ? User.find({ role: 'auditor', accountStatus: 'active' }).select('name email department assignedDistricts').lean()
      : Promise.resolve([]),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project metadata retrieved',
    data: {
      categories: PROJECT_CATEGORIES,
      statuses: PROJECT_STATUSES,
      transitions: STATUS_TRANSITIONS,
      districts: districts.filter(Boolean).sort(),
      gramPanchayats: gramPanchayats.filter(Boolean).sort(),
      blocks: blocks.filter(Boolean).sort(),
      auditors,
    },
  });
});

export const createProject = asyncHandler(async (req, res) => {
  const data = req.body;
  const projectCode = await generateNextProjectId(data.state);

  let panchayatDoc = await Panchayat.findOne({
    name: new RegExp(`^${data.gramPanchayat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    district: new RegExp(`^${data.district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  });

  if (!panchayatDoc) {
    panchayatDoc = await Panchayat.create({
      name: data.gramPanchayat,
      block: data.block,
      district: data.district,
      state: data.state,
      centerCoordinates: {
        type: 'Point',
        coordinates: [data.longitude, data.latitude],
      },
    });
  }

  let contractorDoc = null;
  if (data.contractorDetails?.registrationNumber) {
    contractorDoc = await Contractor.findOne({
      registrationNumber: data.contractorDetails.registrationNumber.toUpperCase(),
    });
  }
  if (!contractorDoc) {
    contractorDoc = await Contractor.findOne({
      name: new RegExp(`^${data.contractorName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
  }
  if (!contractorDoc) {
    contractorDoc = await Contractor.create({
      name: data.contractorName,
      registrationNumber: data.contractorDetails?.registrationNumber || undefined,
      contactPerson: data.contractorDetails?.contactPerson || '',
      phone: data.contractorDetails?.phone || '',
      address: data.contractorDetails?.address || '',
      createdBy: req.user._id,
    });
  }

  const docs = (data.supportingDocuments || []).map((doc) => ({
    ...doc,
    uploadedBy: req.user._id,
    uploadedAt: new Date(),
  }));

  const project = await Project.create({
    projectId: projectCode,
    name: data.name,
    description: data.description,
    category: data.category,
    department: data.department,
    state: data.state,
    district: data.district,
    block: data.block,
    gramPanchayat: data.gramPanchayat,
    village: data.village,
    exactLocation: data.exactLocation,
    panchayat: panchayatDoc._id,
    location: {
      type: 'Point',
      coordinates: [data.longitude, data.latitude],
    },
    ...(data.boundary ? { boundary: data.boundary } : {}),
    contractor: contractorDoc._id,
    contractorName: data.contractorName,
    contractorDetails: data.contractorDetails,
    sanctionedBudget: data.sanctionedBudget,
    fundsReleased: data.fundsReleased,
    reportedExpenditure: data.reportedExpenditure,
    physicalProgress: data.physicalProgress,
    startDate: data.startDate,
    expectedCompletionDate: data.expectedCompletionDate,
    status: data.initialStatus,
    supportingDocuments: docs,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: data.initialStatus,
        changedBy: req.user._id,
        changedByRole: req.user.role,
        reason: `Project registered as ${data.initialStatus}`,
        physicalProgressAtChange: data.physicalProgress,
        changedAt: new Date(),
      },
    ],
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  const initialTranches =
    data.fundsReleased > 0
      ? [
          {
            trancheNumber: 1,
            amount: data.fundsReleased,
            releaseDate: data.startDate,
            referenceNumber: `${projectCode}-TR1`,
            remarks: 'Initial fund release recorded at project registration',
            recordedBy: req.user._id,
            recordedAt: new Date(),
          },
        ]
      : [];

  const budget = await Budget.create({
    projectId: project._id,
    financialYear: data.financialYear || '2026-27',
    sanctionedAmount: data.sanctionedBudget,
    releasedAmount: data.fundsReleased,
    reportedExpenditure: data.reportedExpenditure,
    tranches: initialTranches,
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    description: `Registered project ${project.projectId}: ${project.name}`,
    metadata: {
      projectId: project.projectId,
      category: project.category,
      district: project.district,
      gramPanchayat: project.gramPanchayat,
      sanctionedBudget: project.sanctionedBudget,
      status: project.status,
    },
    req,
  });

  const projectObj = project.toObject();
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Infrastructure project registered successfully',
    data: {
      project: {
        ...projectObj,
        latitude: projectObj.location.coordinates[1],
        longitude: projectObj.location.coordinates[0],
        metrics: computeProjectMetrics(projectObj),
        allowedNextStatuses: getAllowedNextStatuses(projectObj.status, req.user.role),
      },
      budget,
    },
  });
});

export const listProjects = asyncHandler(async (req, res) => {
  const {
    page,
    limit,
    search,
    category,
    status,
    district,
    gramPanchayat,
    block,
    village,
    overdueOnly,
    mine,
    assignedToMe,
    sortBy,
  } = req.validated.query;

  const conditions = [];

  if (!req.user || req.user.role === 'citizen') {
    conditions.push({ status: { $ne: 'Draft' } });
  } else if (req.user.role === 'official') {
    conditions.push({
      $or: [{ status: { $ne: 'Draft' } }, { createdBy: req.user._id }],
    });
  }

  if (mine && req.user) {
    conditions.push({ createdBy: req.user._id });
  }
  if (assignedToMe && req.user) {
    conditions.push({ assignedAuditor: req.user._id });
  }
  if (category) {
    conditions.push({ category });
  }
  if (status) {
    conditions.push({ status });
  }
  if (district) {
    conditions.push({ district: new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
  }
  if (gramPanchayat) {
    conditions.push({
      gramPanchayat: new RegExp(`^${gramPanchayat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
  }
  if (block) {
    conditions.push({ block: new RegExp(`^${block.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
  }
  if (village) {
    conditions.push({ village: new RegExp(village.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
  }
  if (overdueOnly) {
    conditions.push({
      status: { $nin: ['Completed', 'Closed'] },
      expectedCompletionDate: { $lt: new Date() },
    });
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    conditions.push({
      $or: [
        { projectId: regex },
        { name: regex },
        { village: regex },
        { gramPanchayat: regex },
        { district: regex },
        { contractorName: regex },
        { department: regex },
      ],
    });
  }

  const filter = conditions.length > 0 ? { $and: conditions } : {};

  const sortMap = {
    newest: { createdAt: -1 },
    budgetDesc: { sanctionedBudget: -1 },
    deadlineAsc: { expectedCompletionDate: 1 },
    progressDesc: { physicalProgress: -1 },
  };
  const sort = sortMap[sortBy] || { createdAt: -1 };
  const skip = (page - 1) * limit;

  const [projects, total, summaryAgg] = await Promise.all([
    Project.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name role department')
      .populate('assignedAuditor', 'name email department')
      .lean(),
    Project.countDocuments(filter),
    Project.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalSanctioned: { $sum: '$sanctionedBudget' },
          totalReleased: { $sum: '$fundsReleased' },
          totalExpenditure: { $sum: '$reportedExpenditure' },
        },
      },
    ]),
  ]);

  const projectCodes = projects.map((p) => p.projectId);
  const [evidenceDocs, complaintDocs, actionDocs] = projectCodes.length
    ? await Promise.all([
        GeoEvidence.find({ projectId: { $in: projectCodes } })
          .select('projectId stage aiScreening auditorReview fieldPhoto.gpsDriftMeters')
          .lean(),
        Complaint.find({ projectId: { $in: projectCodes } })
          .select('projectId status')
          .lean(),
        AuditAction.find({ projectId: { $in: projectCodes } })
          .select('projectId status')
          .lean(),
      ])
    : [[], [], []];

  const evByProject = new Map();
  for (const ev of evidenceDocs) {
    const arr = evByProject.get(ev.projectId) || [];
    arr.push(ev);
    evByProject.set(ev.projectId, arr);
  }
  const cmpByProject = new Map();
  for (const cmp of complaintDocs) {
    const arr = cmpByProject.get(cmp.projectId) || [];
    arr.push(cmp);
    cmpByProject.set(cmp.projectId, arr);
  }
  const actByProject = new Map();
  for (const act of actionDocs) {
    const arr = actByProject.get(act.projectId) || [];
    arr.push(act);
    actByProject.set(act.projectId, arr);
  }

  const enriched = projects.map((proj) => ({
    ...proj,
    latitude: proj.location?.coordinates?.[1] ?? null,
    longitude: proj.location?.coordinates?.[0] ?? null,
    metrics: computeProjectMetrics(proj),
    riskAssessment: computeProjectRiskProfile(
      proj,
      evByProject.get(proj.projectId) || [],
      cmpByProject.get(proj.projectId) || [],
      actByProject.get(proj.projectId) || []
    ),
  }));

  const agg = summaryAgg[0] || { totalSanctioned: 0, totalReleased: 0, totalExpenditure: 0 };

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Projects retrieved',
    data: {
      projects: enriched,
      summary: {
        totalProjects: total,
        totalSanctioned: agg.totalSanctioned,
        totalReleased: agg.totalReleased,
        totalExpenditure: agg.totalExpenditure,
      },
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getProjectById = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectVisible(project, req.user);

  await project.populate([
    { path: 'createdBy', select: 'name email role department designation' },
    { path: 'assignedAuditor', select: 'name email role department' },
    { path: 'panchayat', select: 'name block district state code' },
    { path: 'contractor', select: 'name registrationNumber contactPerson phone address' },
    { path: 'statusHistory.changedBy', select: 'name email role' },
  ]);

  const [budget, evidenceList, complaintsList, actionsList] = await Promise.all([
    Budget.findOne({ projectId: project._id })
      .populate('tranches.recordedBy', 'name role')
      .populate('revisions.updatedBy', 'name role')
      .lean(),
    GeoEvidence.find({ projectId: project.projectId }).sort({ createdAt: -1 }).lean(),
    Complaint.find({ projectId: project.projectId }).sort({ createdAt: -1 }).lean(),
    AuditAction.find({ projectId: project.projectId }).sort({ createdAt: -1 }).lean(),
  ]);

  const includeContact = req.user?.role === 'auditor' || req.user?.role === 'admin';
  const sanitizedComplaints = complaintsList.map((c) => {
    if (includeContact) return c;
    const { citizenContact, ...rest } = c;
    return rest;
  });

  const projObj = project.toObject();
  const riskAssessment = computeProjectRiskProfile(
    projObj,
    evidenceList,
    complaintsList,
    actionsList
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project details retrieved',
    data: {
      project: {
        ...projObj,
        latitude: projObj.location?.coordinates?.[1] ?? null,
        longitude: projObj.location?.coordinates?.[0] ?? null,
        metrics: computeProjectMetrics(projObj),
        riskAssessment,
        allowedNextStatuses: getAllowedNextStatuses(projObj.status, req.user?.role),
      },
      budget,
      complaints: sanitizedComplaints,
      auditActions: actionsList,
    },
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectEditable(project, req.user);

  const updates = req.body;
  const effectiveStart = updates.startDate || project.startDate;
  const effectiveEnd = updates.expectedCompletionDate || project.expectedCompletionDate;
  if (effectiveEnd < effectiveStart) {
    throw new AppError(
      400,
      'INVALID_DATES',
      'Expected completion date must be on or after the project start date'
    );
  }

  const scalarFields = [
    'name',
    'description',
    'category',
    'department',
    'state',
    'district',
    'block',
    'gramPanchayat',
    'village',
    'exactLocation',
    'contractorName',
    'contractorDetails',
    'physicalProgress',
    'startDate',
    'expectedCompletionDate',
    'boundary',
  ];

  for (const field of scalarFields) {
    if (updates[field] !== undefined) {
      project[field] = updates[field];
    }
  }

  if (updates.latitude !== undefined || updates.longitude !== undefined) {
    const currentLng = project.location.coordinates[0];
    const currentLat = project.location.coordinates[1];
    project.location = {
      type: 'Point',
      coordinates: [
        updates.longitude !== undefined ? updates.longitude : currentLng,
        updates.latitude !== undefined ? updates.latitude : currentLat,
      ],
    };
  }

  if (updates.supportingDocuments !== undefined) {
    project.supportingDocuments = updates.supportingDocuments.map((doc) => ({
      ...doc,
      uploadedBy: doc.uploadedBy || req.user._id,
      uploadedAt: doc.uploadedAt || new Date(),
    }));
  }

  project.updatedBy = req.user._id;
  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    description: `Updated details for project ${project.projectId}`,
    metadata: { projectId: project.projectId, updatedFields: Object.keys(updates) },
    req,
  });

  const projObj = project.toObject();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project updated successfully',
    data: {
      project: {
        ...projObj,
        latitude: projObj.location.coordinates[1],
        longitude: projObj.location.coordinates[0],
        metrics: computeProjectMetrics(projObj),
        allowedNextStatuses: getAllowedNextStatuses(projObj.status, req.user.role),
      },
    },
  });
});

export const transitionProjectStatus = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  const { toStatus, reason, physicalProgress, actualCompletionDate } = req.body;

  if (
    req.user.role === 'official' &&
    project.createdBy?.toString() !== req.user._id.toString()
  ) {
    throw new AppError(403, 'FORBIDDEN', 'Officials can only update status for projects they registered');
  }

  const check = canTransitionStatus(project.status, toStatus, req.user.role);
  if (!check.allowed) {
    throw new AppError(
      check.code === 'ROLE_TRANSITION_FORBIDDEN' ? 403 : 400,
      check.code,
      check.message
    );
  }

  const previousStatus = project.status;
  const effectiveProgress =
    physicalProgress !== undefined ? physicalProgress : project.physicalProgress;

  if (toStatus === 'Completed' && effectiveProgress < 100) {
    throw new AppError(
      400,
      'INCOMPLETE_PROGRESS_FOR_COMPLETION',
      'Physical progress must be 100% before transitioning a project to Completed'
    );
  }

  project.status = toStatus;
  project.physicalProgress = effectiveProgress;
  project.updatedBy = req.user._id;

  if (toStatus === 'Completed') {
    const completionDate = actualCompletionDate || project.actualCompletionDate || new Date();
    if (completionDate < project.startDate) {
      throw new AppError(
        400,
        'INVALID_COMPLETION_DATE',
        'Actual completion date cannot precede project start date'
      );
    }
    project.actualCompletionDate = completionDate;
  } else if (actualCompletionDate !== undefined) {
    project.actualCompletionDate = actualCompletionDate;
  }

  project.statusHistory.push({
    fromStatus: previousStatus,
    toStatus,
    changedBy: req.user._id,
    changedByRole: req.user.role,
    reason,
    physicalProgressAtChange: effectiveProgress,
    changedAt: new Date(),
  });

  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROJECT_STATUS_CHANGED',
    entityType: 'Project',
    entityId: project._id,
    description: `${project.projectId} transitioned ${previousStatus} -> ${toStatus}`,
    metadata: {
      projectId: project.projectId,
      fromStatus: previousStatus,
      toStatus,
      reason,
      physicalProgress: effectiveProgress,
    },
    req,
  });

  const projObj = project.toObject();
  return sendSuccess(res, {
    statusCode: 200,
    message: `Project status updated to '${toStatus}'`,
    data: {
      project: {
        ...projObj,
        latitude: projObj.location.coordinates[1],
        longitude: projObj.location.coordinates[0],
        metrics: computeProjectMetrics(projObj),
        allowedNextStatuses: getAllowedNextStatuses(projObj.status, req.user.role),
      },
    },
  });
});

export const assignProjectAuditor = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  const { auditorId } = req.body;

  const auditor = await User.findById(auditorId);
  if (!auditor || auditor.role !== 'auditor' || auditor.accountStatus !== 'active') {
    throw new AppError(400, 'INVALID_AUDITOR', 'Selected user must be an active auditor');
  }

  project.assignedAuditor = auditor._id;
  project.updatedBy = req.user._id;
  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROJECT_AUDITOR_ASSIGNED',
    entityType: 'Project',
    entityId: project._id,
    description: `Assigned auditor ${auditor.email} to ${project.projectId}`,
    metadata: { projectId: project.projectId, auditorId: auditor._id, auditorEmail: auditor.email },
    req,
  });

  await project.populate('assignedAuditor', 'name email department');
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Auditor assigned to project',
    data: {
      assignedAuditor: project.assignedAuditor,
    },
  });
});

export const getProjectTimeline = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectVisible(project, req.user);

  await project.populate('statusHistory.changedBy', 'name email role');
  const [budget, activityLogs] = await Promise.all([
    Budget.findOne({ projectId: project._id })
      .populate('tranches.recordedBy', 'name role')
      .populate('revisions.updatedBy', 'name role')
      .lean(),
    ActivityLog.find({ entityType: 'Project', entityId: project._id.toString() })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('userId', 'name email role')
      .lean(),
  ]);

  const events = [];

  for (const item of project.statusHistory || []) {
    events.push({
      id: `status-${item._id}`,
      type: 'status',
      timestamp: item.changedAt,
      title: item.fromStatus
        ? `Status changed: ${item.fromStatus} -> ${item.toStatus}`
        : `Project registered as ${item.toStatus}`,
      description: item.reason || `Physical progress at ${item.physicalProgressAtChange}%`,
      actor: item.changedBy?.name || item.changedByRole,
      actorRole: item.changedByRole,
      physicalProgress: item.physicalProgressAtChange,
    });
  }

  for (const tranche of budget?.tranches || []) {
    events.push({
      id: `tranche-${tranche._id}`,
      type: 'tranche',
      timestamp: tranche.releaseDate || tranche.recordedAt,
      title: `Fund Tranche #${tranche.trancheNumber} Released`,
      description: `${tranche.remarks || 'Tranche disbursement'} (Ref: ${tranche.referenceNumber || 'N/A'})`,
      amount: tranche.amount,
      actor: tranche.recordedBy?.name || 'Official',
      actorRole: tranche.recordedBy?.role || 'official',
    });
  }

  for (const rev of budget?.revisions || []) {
    events.push({
      id: `revision-${rev._id}`,
      type: 'budget_revision',
      timestamp: rev.updatedAt,
      title: 'Financial Figures Updated',
      description: rev.reason,
      actor: rev.updatedBy?.name || 'Official',
      actorRole: rev.updatedBy?.role || 'official',
    });
  }

  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project timeline retrieved',
    data: {
      projectId: project.projectId,
      events,
      activityLogs,
    },
  });
});

export const getProjectStatistics = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectVisible(project, req.user);

  const budget = await Budget.findOne({ projectId: project._id }).lean();
  const metrics = computeProjectMetrics(project);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project financial and schedule statistics retrieved',
    data: {
      projectId: project.projectId,
      status: project.status,
      sanctionedBudget: project.sanctionedBudget,
      fundsReleased: project.fundsReleased,
      reportedExpenditure: project.reportedExpenditure,
      physicalProgress: project.physicalProgress,
      trancheCount: budget?.tranches?.length || 0,
      revisionCount: budget?.revisions?.length || 0,
      metrics,
    },
  });
});

export const getProjectBudget = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectVisible(project, req.user);

  let budget = await Budget.findOne({ projectId: project._id })
    .populate('tranches.recordedBy', 'name email role')
    .populate('revisions.updatedBy', 'name email role');

  if (!budget) {
    budget = await Budget.create({
      projectId: project._id,
      sanctionedAmount: project.sanctionedBudget,
      releasedAmount: project.fundsReleased,
      reportedExpenditure: project.reportedExpenditure,
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project budget ledger retrieved',
    data: {
      budget,
      metrics: computeProjectMetrics(project),
    },
  });
});

export const addBudgetTranche = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectEditable(project, req.user);

  const { amount, releaseDate, referenceNumber, remarks } = req.body;

  let budget = await Budget.findOne({ projectId: project._id });
  if (!budget) {
    budget = await Budget.create({
      projectId: project._id,
      sanctionedAmount: project.sanctionedBudget,
      releasedAmount: project.fundsReleased,
      reportedExpenditure: project.reportedExpenditure,
    });
  }

  const nextNumber = (budget.tranches?.length || 0) + 1;
  budget.tranches.push({
    trancheNumber: nextNumber,
    amount,
    releaseDate,
    referenceNumber,
    remarks,
    recordedBy: req.user._id,
    recordedAt: new Date(),
  });

  budget.releasedAmount = Number(budget.releasedAmount) + Number(amount);
  await budget.save();

  project.fundsReleased = budget.releasedAmount;
  project.updatedBy = req.user._id;
  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'BUDGET_TRANCHE_RELEASED',
    entityType: 'Project',
    entityId: project._id,
    description: `Recorded fund tranche #${nextNumber} of INR ${amount} for ${project.projectId}`,
    metadata: { projectId: project.projectId, trancheNumber: nextNumber, amount, referenceNumber },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Fund tranche #${nextNumber} recorded`,
    data: {
      budget,
      metrics: computeProjectMetrics(project),
    },
  });
});

export const updateProjectBudget = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectEditable(project, req.user);

  const { sanctionedAmount, releasedAmount, reportedExpenditure, financialYear, reason } = req.body;

  let budget = await Budget.findOne({ projectId: project._id });
  if (!budget) {
    budget = await Budget.create({
      projectId: project._id,
      sanctionedAmount: project.sanctionedBudget,
      releasedAmount: project.fundsReleased,
      reportedExpenditure: project.reportedExpenditure,
    });
  }

  const previousSanctioned = budget.sanctionedAmount;
  const previousReleased = budget.releasedAmount;
  const previousExpenditure = budget.reportedExpenditure;

  const nextSanctioned = sanctionedAmount !== undefined ? sanctionedAmount : previousSanctioned;
  const nextReleased = releasedAmount !== undefined ? releasedAmount : previousReleased;
  const nextExpenditure =
    reportedExpenditure !== undefined ? reportedExpenditure : previousExpenditure;

  budget.sanctionedAmount = nextSanctioned;
  budget.releasedAmount = nextReleased;
  budget.reportedExpenditure = nextExpenditure;
  if (financialYear) {
    budget.financialYear = financialYear;
  }

  budget.revisions.push({
    previousSanctioned,
    newSanctioned: nextSanctioned,
    previousReleased,
    newReleased: nextReleased,
    previousExpenditure,
    newExpenditure: nextExpenditure,
    reason,
    updatedBy: req.user._id,
    updatedAt: new Date(),
  });

  await budget.save();

  project.sanctionedBudget = nextSanctioned;
  project.fundsReleased = nextReleased;
  project.reportedExpenditure = nextExpenditure;
  project.updatedBy = req.user._id;
  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'PROJECT_BUDGET_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    description: `Updated budget/expenditure figures for ${project.projectId}`,
    metadata: {
      projectId: project.projectId,
      previousSanctioned,
      nextSanctioned,
      previousReleased,
      nextReleased,
      previousExpenditure,
      nextExpenditure,
      reason,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project budget figures updated',
    data: {
      budget,
      metrics: computeProjectMetrics(project),
    },
  });
});

export const addProjectDocument = asyncHandler(async (req, res) => {
  const project = await findProjectByIdentifier(req.params.id);
  assertProjectVisible(project, req.user);

  const {
    title,
    documentType,
    referenceNumber,
    fileName,
    mimeType,
    fileDataUrl,
    url,
    latitude,
    longitude,
    notes,
  } = req.body;

  project.supportingDocuments.push({
    title,
    documentType: documentType || 'Measurement Book',
    referenceNumber: referenceNumber || '',
    fileName: fileName || '',
    mimeType: mimeType || '',
    fileDataUrl: fileDataUrl || '',
    url: url || '',
    latitude: latitude ?? project.location?.coordinates?.[1] ?? null,
    longitude: longitude ?? project.location?.coordinates?.[0] ?? null,
    notes: notes || '',
    uploadedBy: req.user._id,
    uploadedAt: new Date(),
  });
  project.updatedBy = req.user._id;
  await project.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DOCUMENT_CAPTURED',
    entityType: 'Project',
    entityId: project._id,
    description: `Captured supporting document "${title}" (${documentType}) for ${project.projectId}`,
    metadata: { projectId: project.projectId, documentType, referenceNumber },
    req,
  });

  const savedDoc = project.supportingDocuments[project.supportingDocuments.length - 1];
  return sendSuccess(res, {
    statusCode: 201,
    message: `Supporting document "${title}" captured with timestamp & geo-reference.`,
    data: {
      document: savedDoc,
      supportingDocuments: project.supportingDocuments,
    },
  });
});
