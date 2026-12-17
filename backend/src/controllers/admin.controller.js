import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { ActivityLog } from '../models/ActivityLog.js';
import { Project } from '../models/Project.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { recordActivity } from '../services/activityLog.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDemoUsers = asyncHandler(async (_req, res) => {
  const users = await User.find({ isDemoAccount: true })
    .select('name email role department designation assignedDistricts assignedPanchayats accountStatus demoAccessId createdAt')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return sendSuccess(res, { data: { users } });
});

export const createDemoUser = asyncHandler(async (req, res) => {
  const { name, role, department, district, gramPanchayat, designation } = req.body;
  if ((role === 'auditor' || role === 'official') && !department.trim()) {
    throw new AppError(400, 'DEPARTMENT_REQUIRED', 'Department is required for auditor and official demo accounts.');
  }

  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const roleTag = role === 'citizen' ? 'CIT' : role === 'auditor' ? 'AUD' : 'OFF';
  const demoAccessId = `JUDGE-${roleTag}-${suffix}`;
  const email = `judge.${roleTag.toLowerCase()}.${suffix.toLowerCase()}@nigrani.local`;
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
  const assignedDistricts = district ? [district] : [];
  const assignedPanchayats = gramPanchayat ? [gramPanchayat] : [];

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    department,
    designation: designation?.trim() || 'Judge showcase profile (Demo)',
    assignedDistricts,
    assignedPanchayats,
    accountStatus: 'active',
    emailVerified: true,
    isDemoAccount: true,
    demoAccessId,
  });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DEMO_USER_CREATED',
    entityType: 'User',
    entityId: user._id,
    description: `Created judge demonstration ${role} account (${demoAccessId})`,
    metadata: { role, demoAccessId, assignedDistricts, assignedPanchayats },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Demo ${role} profile created with Judge ID ${demoAccessId}.`,
    data: { user: user.toJSON(), demoAccessId },
  });
});

export const updateDemoUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const { accountStatus } = req.body;

  const target = await User.findOne({ _id: id, isDemoAccount: true });
  if (!target) {
    throw new AppError(404, 'DEMO_USER_NOT_FOUND', 'Demo account not found.');
  }
  if (target._id.equals(req.user._id) || target.demoAccessId?.startsWith('AUTHOR-')) {
    throw new AppError(400, 'AUTHOR_LOCKOUT_PREVENTED', 'Cannot deactivate an active author master ID.');
  }

  target.accountStatus = accountStatus;
  await target.save();

  if (accountStatus !== 'active') {
    await Session.updateMany(
      { userId: target._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'Demo account deactivated' } }
    );
  }

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DEMO_USER_UPDATED',
    entityType: 'User',
    entityId: target._id,
    description: `Set demo profile ${target.demoAccessId} to ${accountStatus}`,
    req,
  });

  return sendSuccess(res, {
    message: `Demo account ${target.demoAccessId} marked ${accountStatus}.`,
    data: { user: target.toJSON() },
  });
});

export const deleteDemoUser = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const target = await User.findOne({ _id: id, isDemoAccount: true });
  if (!target) {
    throw new AppError(404, 'DEMO_USER_NOT_FOUND', 'Demo account not found.');
  }
  if (
    target._id.equals(req.user._id) ||
    ['AUTHOR-NIGRANI-01', 'JUDGE-ADMIN-01'].includes(target.demoAccessId)
  ) {
    throw new AppError(400, 'CORE_DEMO_PROTECTED', 'Core seeded author and admin judge IDs cannot be deleted.');
  }

  await Session.updateMany(
    { userId: target._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'Demo account deleted' } }
  );
  await User.deleteOne({ _id: target._id });

  await recordActivity({
    userId: req.user._id,
    actorRole: req.user.role,
    action: 'DEMO_USER_DELETED',
    entityType: 'User',
    entityId: target._id,
    description: `Removed demo profile ${target.demoAccessId || target.email}`,
    req,
  });

  return sendSuccess(res, {
    message: 'Demo profile removed.',
    data: { deletedId: id },
  });
});

export const getAdminDashboard = asyncHandler(async (req, res) => {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const now = new Date();

  if (req.user.isDemoAccount) {
    const demoUsers = await User.find({ isDemoAccount: true }).select('_id role accountStatus').lean();
    const demoUserIds = demoUsers.map((user) => user._id);
    const [activeSessions, loginsLast24h, recentLogs, projectStats, overdueProjectsCount] = await Promise.all([
      Session.countDocuments({ userId: { $in: demoUserIds }, revokedAt: null, expiresAt: { $gt: now } }),
      ActivityLog.countDocuments({ userId: { $in: demoUserIds }, action: 'DEMO_LOGIN', createdAt: { $gte: since24h } }),
      ActivityLog.find({ userId: { $in: demoUserIds } }).sort({ createdAt: -1 }).limit(10).populate('userId', 'name role').lean(),
      Project.aggregate([
        { $match: { isDemoData: true } },
        { $group: { _id: '$status', count: { $sum: 1 }, sanctioned: { $sum: '$sanctionedBudget' }, released: { $sum: '$fundsReleased' }, expenditure: { $sum: '$reportedExpenditure' } } },
      ]),
      Project.countDocuments({ isDemoData: true, status: { $nin: ['Completed', 'Closed'] }, expectedCompletionDate: { $lt: now } }),
    ]);
    const roleBreakdown = { admin: 0, official: 0, auditor: 0, citizen: 0 };
    for (const user of demoUsers) roleBreakdown[user.role] += 1;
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
    for (const row of projectStats) {
      projectSummary.totalProjects += row.count;
      projectSummary.totalSanctionedBudget += row.sanctioned;
      projectSummary.totalFundsReleased += row.released;
      projectSummary.totalReportedExpenditure += row.expenditure;
      if (row._id === 'Completed' || row._id === 'Closed') projectSummary.completedProjects += row.count;
      else if (row._id === 'Delayed') projectSummary.delayedProjects += row.count;
      else if (row._id === 'Flagged for Review') projectSummary.flaggedProjects += row.count;
      else if (['In Progress', 'Approved', 'Not Started'].includes(row._id)) projectSummary.ongoingProjects += row.count;
    }

    return sendSuccess(res, {
      message: 'Demo administrator overview loaded',
      data: {
        counts: {
          totalUsers: demoUsers.length,
          activeUsers: demoUsers.filter((user) => user.accountStatus === 'active').length,
          pendingApprovals: 0,
          suspendedUsers: demoUsers.filter((user) => user.accountStatus === 'suspended').length,
          rejectedUsers: demoUsers.filter((user) => user.accountStatus === 'rejected').length,
          activeSessions,
          loginsLast24h,
        },
        roleBreakdown,
        projectSummary,
        pendingAccounts: [],
        recentLogs,
      },
    });
  }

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
