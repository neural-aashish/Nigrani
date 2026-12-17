import { ActivityLog } from '../models/ActivityLog.js';
import { Project } from '../models/Project.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { computeProjectMetrics } from '../services/projectLifecycle.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const visibilityMatch =
    req.user.role === 'citizen'
      ? { status: { $ne: 'Draft' } }
      : req.user.role === 'official'
        ? { $or: [{ status: { $ne: 'Draft' } }, { createdBy: req.user._id }] }
        : {};

  const now = new Date();

  const [
    activeSessionsCount,
    recentActivities,
    projectAgg,
    overdueCount,
    recentProjects,
    myProjectsCount,
    assignedProjectsCount,
  ] = await Promise.all([
    Session.countDocuments({
      userId: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    }),
    ActivityLog.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(8).lean(),
    Project.aggregate([
      { $match: visibilityMatch },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          sanctionedBudget: { $sum: '$sanctionedBudget' },
          fundsReleased: { $sum: '$fundsReleased' },
          reportedExpenditure: { $sum: '$reportedExpenditure' },
        },
      },
    ]),
    Project.countDocuments({
      ...visibilityMatch,
      status: { $nin: ['Completed', 'Closed'] },
      expectedCompletionDate: { $lt: now },
    }),
    Project.find(visibilityMatch)
      .sort({ updatedAt: -1 })
      .limit(6)
      .select(
        'projectId name category district gramPanchayat status sanctionedBudget fundsReleased reportedExpenditure physicalProgress startDate expectedCompletionDate isDemoData'
      )
      .lean(),
    req.user.role === 'official'
      ? Project.countDocuments({ createdBy: req.user._id })
      : Promise.resolve(0),
    req.user.role === 'auditor'
      ? Project.countDocuments({ assignedAuditor: req.user._id })
      : Promise.resolve(0),
  ]);

  let totalProjects = 0;
  let completedProjects = 0;
  let ongoingProjects = 0;
  let delayedProjects = 0;
  let flaggedProjects = 0;
  let pendingVerificationProjects = 0;
  let totalSanctionedBudget = 0;
  let totalFundsReleased = 0;
  let totalReportedExpenditure = 0;

  for (const row of projectAgg) {
    totalProjects += row.count;
    totalSanctionedBudget += row.sanctionedBudget;
    totalFundsReleased += row.fundsReleased;
    totalReportedExpenditure += row.reportedExpenditure;
    if (row._id === 'Completed' || row._id === 'Closed') {
      completedProjects += row.count;
    } else if (row._id === 'Delayed') {
      delayedProjects += row.count;
    } else if (row._id === 'Flagged for Review') {
      flaggedProjects += row.count;
    } else if (row._id === 'Pending Verification') {
      pendingVerificationProjects += row.count;
    } else if (row._id === 'In Progress' || row._id === 'Approved' || row._id === 'Not Started') {
      ongoingProjects += row.count;
    }
  }

  const baseOverview = {
    user: req.user.toJSON(),
    activeSessionsCount,
    recentActivities,
    projectSummary: {
      totalProjects,
      completedProjects,
      ongoingProjects,
      delayedProjects,
      overdueProjects: overdueCount,
      flaggedProjects,
      pendingVerificationProjects,
      totalSanctionedBudget,
      totalFundsReleased,
      totalReportedExpenditure,
      myProjectsCount,
      assignedProjectsCount,
    },
    recentProjects: recentProjects.map((p) => ({
      ...p,
      metrics: computeProjectMetrics(p),
    })),
    phase: {
      current: 'Phase 2: Project Registration, Budgets & Status Lifecycle',
      activeCapabilities: [
        'JWT Authentication & Refresh Token Rotation',
        'Role-Based Access Control (RBAC)',
        'Project Registration & Panchayat Directory',
        'Budget Sanction, Tranche Releases & Utilization Tracking',
        'Role-Enforced Project Status Lifecycle',
      ],
      upcomingModules: [
        { phase: 'Phase 3', title: 'GIS Monitoring & Geo-Tagged Evidence Uploads' },
        { phase: 'Phase 4', title: 'AI Image Verification & Metadata Screening' },
        { phase: 'Phase 5-6', title: 'Financial Anomaly & Nigrani Risk Intelligence' },
        { phase: 'Phase 7-8', title: 'Citizen Portal, Audit Decisions & PDF/Excel Reports' },
      ],
    },
  };

  if (req.user.role === 'admin') {
    const [totalUsers, pendingApprovals, activeUsers, suspendedUsers, totalLogs] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ accountStatus: 'pending' }),
      User.countDocuments({ accountStatus: 'active' }),
      User.countDocuments({ accountStatus: 'suspended' }),
      ActivityLog.countDocuments({}),
    ]);

    baseOverview.adminSummary = {
      totalUsers,
      pendingApprovals,
      activeUsers,
      suspendedUsers,
      totalLogs,
    };
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dashboard overview loaded',
    data: baseOverview,
  });
});
