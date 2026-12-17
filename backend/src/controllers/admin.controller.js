import { ActivityLog } from '../models/ActivityLog.js';
import { Project } from '../models/Project.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const now = new Date();

  const [
    totalUsers,
    activeUsers,
    pendingApprovals,
    suspendedUsers,
    rejectedUsers,
    activeSessions,
    loginsLast24h,
    roleAggregation,
    recentLogs,
    pendingAccounts,
    projectStatsAgg,
    overdueProjectsCount,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ accountStatus: 'active' }),
    User.countDocuments({ accountStatus: 'pending' }),
    User.countDocuments({ accountStatus: 'suspended' }),
    User.countDocuments({ accountStatus: 'rejected' }),
    Session.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
    ActivityLog.countDocuments({ action: 'AUTH_LOGIN', createdAt: { $gte: since24h } }),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ActivityLog.find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('userId', 'name email role')
      .lean(),
    User.find({ accountStatus: 'pending' }).sort({ createdAt: 1 }).limit(10).lean(),
    Project.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          sanctioned: { $sum: '$sanctionedBudget' },
          released: { $sum: '$fundsReleased' },
          expenditure: { $sum: '$reportedExpenditure' },
        },
      },
    ]),
    Project.countDocuments({
      status: { $nin: ['Completed', 'Closed'] },
      expectedCompletionDate: { $lt: now },
    }),
  ]);

  const roleBreakdown = {
    admin: 0,
    official: 0,
    auditor: 0,
    citizen: 0,
  };
  for (const row of roleAggregation) {
    if (row._id in roleBreakdown) {
      roleBreakdown[row._id] = row.count;
    }
  }

  const projectSummary = {
    totalProjects: 0,
    completedProjects: 0,
    ongoingProjects: 0,
    delayedProjects: 0,
    overdueProjects: overdueProjectsCount,
    flaggedProjects: 0,
    totalSanctionedBudget: 0,
    totalFundsReleased: 0,
    totalReportedExpenditure: 0,
  };

  for (const row of projectStatsAgg) {
    projectSummary.totalProjects += row.count;
    projectSummary.totalSanctionedBudget += row.sanctioned;
    projectSummary.totalFundsReleased += row.released;
    projectSummary.totalReportedExpenditure += row.expenditure;
    if (row._id === 'Completed' || row._id === 'Closed') {
      projectSummary.completedProjects += row.count;
    } else if (row._id === 'Delayed') {
      projectSummary.delayedProjects += row.count;
    } else if (row._id === 'Flagged for Review') {
      projectSummary.flaggedProjects += row.count;
    } else if (row._id === 'In Progress' || row._id === 'Approved' || row._id === 'Not Started') {
      projectSummary.ongoingProjects += row.count;
    }
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Admin dashboard metrics loaded',
    data: {
      counts: {
        totalUsers,
        activeUsers,
        pendingApprovals,
        suspendedUsers,
        rejectedUsers,
        activeSessions,
        loginsLast24h,
      },
      roleBreakdown,
      projectSummary,
      pendingAccounts,
      recentLogs,
    },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, role, accountStatus, search } = req.validated.query;
  const filter = {};

  if (role) {
    filter.role = role;
  }
  if (accountStatus) {
    filter.accountStatus = accountStatus;
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { email: regex }, { department: regex }];
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Users retrieved',
    data: { users },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const user = await User.findById(id);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const [activeSessions, recentLogs] = await Promise.all([
    Session.countDocuments({
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }),
    ActivityLog.find({ userId: user._id }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User detail retrieved',
    data: {
      user: user.toJSON(),
      activeSessions,
      recentLogs,
    },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.body;

  const targetUser = await User.findById(id);
  if (!targetUser) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const isSelf = targetUser._id.equals(req.user._id);
  if (isSelf) {
    if (updates.accountStatus && updates.accountStatus !== 'active') {
      throw new AppError(400, 'SELF_LOCKOUT_PREVENTED', 'You cannot deactivate or suspend your own admin account');
    }
    if (updates.role && updates.role !== 'admin') {
      throw new AppError(400, 'SELF_DEMOTION_PREVENTED', 'You cannot remove your own admin role');
    }
  }

  const previousStatus = targetUser.accountStatus;
  const previousRole = targetUser.role;

  if (updates.accountStatus !== undefined) {
    targetUser.accountStatus = updates.accountStatus;
    if (updates.accountStatus === 'active' || updates.accountStatus === 'rejected') {
      targetUser.approvedBy = req.user._id;
      targetUser.approvedAt = new Date();
    }
  }
  if (updates.role !== undefined) {
    targetUser.role = updates.role;
  }
  if (updates.approvalNote !== undefined) {
    targetUser.approvalNote = updates.approvalNote;
  }
  if (updates.department !== undefined) {
    targetUser.department = updates.department;
  }
  if (updates.designation !== undefined) {
    targetUser.designation = updates.designation;
  }
  if (updates.assignedDistricts !== undefined) {
    targetUser.assignedDistricts = updates.assignedDistricts;
  }
  if (updates.assignedPanchayats !== undefined) {
    targetUser.assignedPanchayats = updates.assignedPanchayats;
  }

  await targetUser.save();

  if (targetUser.accountStatus === 'suspended' || targetUser.accountStatus === 'rejected') {
    await Session.updateMany(
      { userId: targetUser._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: `Account ${targetUser.accountStatus} by admin` } }
    );
  }

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'ADMIN_USER_UPDATED',
    entityType: 'User',
    entityId: targetUser._id,
    description: `Updated user ${targetUser.email} (${previousStatus} -> ${targetUser.accountStatus})`,
    metadata: {
      targetEmail: targetUser.email,
      previousStatus,
      newStatus: targetUser.accountStatus,
      previousRole,
      newRole: targetUser.role,
      assignedDistricts: targetUser.assignedDistricts,
      assignedPanchayats: targetUser.assignedPanchayats,
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User record updated',
    data: { user: targetUser.toJSON() },
  });
});

export const listActivityLogs = asyncHandler(async (req, res) => {
  const { page, limit, action, actorRole, userId, search } = req.validated.query;
  const filter = {};

  if (action) {
    filter.action = action;
  }
  if (actorRole) {
    filter.actorRole = actorRole;
  }
  if (userId) {
    filter.userId = userId;
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ description: regex }, { action: regex }, { entityType: regex }];
  }

  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email role')
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Activity logs retrieved',
    data: { logs },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
