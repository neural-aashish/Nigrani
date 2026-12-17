import { Complaint } from '../models/Complaint.js';
import { generateNextPrefixedId } from '../models/Counter.js';
import { Project } from '../models/Project.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function serializeComplaint(doc, includeContact = false) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (!includeContact) {
    delete obj.citizenContact;
  }
  return obj;
}

export const listComplaints = asyncHandler(async (req, res) => {
  const { projectId, status, category } = req.query;
  const filter = {};
  if (projectId) filter.projectId = String(projectId).trim().toUpperCase();
  if (status) filter.status = String(status).trim();
  if (category) filter.category = String(category).trim();

  const includeContact =
    req.user?.role === 'auditor' || req.user?.role === 'admin';

  const complaints = await Complaint.find(filter)
    .sort({ createdAt: -1 })
    .limit(80)
    .lean();

  const openCount = complaints.filter((c) =>
    ['Open', 'Under Investigation'].includes(c.status)
  ).length;

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Citizen complaints retrieved',
    data: {
      complaints: complaints.map((c) => serializeComplaint(c, includeContact)),
      summary: {
        total: complaints.length,
        openCount,
        resolvedCount: complaints.length - openCount,
      },
    },
  });
});

export const createComplaint = asyncHandler(async (req, res) => {
  const {
    projectId,
    citizenName,
    citizenContact,
    category,
    description,
    locationNote,
    latitude,
    longitude,
  } = req.body;

  const project = await Project.findOne({ projectId: projectId.toUpperCase() });
  if (!project || project.status === 'Draft') {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Public project ${projectId} was not found.`);
  }

  const effectiveName = req.user?.name || citizenName?.trim();
  if (!effectiveName) {
    throw new AppError(400, 'CITIZEN_NAME_REQUIRED', 'Enter your name or sign in to submit a complaint.');
  }

  const complaintId = await generateNextPrefixedId('CMP');
  const created = await Complaint.create({
    complaintId,
    project: project._id,
    projectId: project.projectId,
    submittedBy: req.user?._id || null,
    citizenName: effectiveName,
    citizenContact: citizenContact || req.user?.email || '',
    category,
    description,
    locationNote,
    latitude: latitude ?? project.location?.coordinates?.[1] ?? null,
    longitude: longitude ?? project.location?.coordinates?.[0] ?? null,
    status: 'Open',
    isDemoData: Boolean(project.isDemoData),
  });

  if (req.user) {
    await recordActivity({
      userId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPLAINT_SUBMITTED',
      entityType: 'Project',
      entityId: project._id,
      description: `Citizen complaint ${complaintId} filed on ${project.projectId}: ${category}`,
      metadata: { complaintId, projectId: project.projectId, category },
      req,
    });
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: `Citizen complaint ${complaintId} registered for auditor review.`,
    data: {
      complaint: serializeComplaint(created, true),
    },
  });
});

export const resolveComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findOne({
    complaintId: req.params.complaintId.toUpperCase(),
  });
  if (!complaint) {
    throw new AppError(404, 'COMPLAINT_NOT_FOUND', 'Complaint record was not found.');
  }

  complaint.status = req.body.status;
  complaint.resolutionNote = req.body.resolutionNote;
  complaint.resolvedBy = req.user._id;
  complaint.resolvedByName = req.user.name;
  complaint.resolvedAt = ['Action Taken', 'Dismissed'].includes(req.body.status)
    ? new Date()
    : null;
  await complaint.save();

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'COMPLAINT_REVIEWED',
    entityType: 'Project',
    entityId: complaint.project,
    description: `Updated complaint ${complaint.complaintId} to '${complaint.status}'`,
    metadata: {
      complaintId: complaint.complaintId,
      projectId: complaint.projectId,
      status: complaint.status,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Complaint ${complaint.complaintId} marked ${complaint.status}.`,
    data: {
      complaint: serializeComplaint(complaint, true),
    },
  });
});
