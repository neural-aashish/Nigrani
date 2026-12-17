import { ActivityLog } from '../models/ActivityLog.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const [activeSessionsCount, recentActivities] = await Promise.all([
    Session.countDocuments({
      userId: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }),
    ActivityLog.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(8).lean(),
  ]);

  const baseOverview = {
    user: req.user.toJSON(),
    activeSessionsCount,
    recentActivities,
    phase: {
      current: 'Phase 1: Foundation',
      activeCapabilities: [
        'JWT Authentication & Refresh Token Rotation',
        'Role-Based Access Control (RBAC)',
        'Active Session Management',
        'Immutable Activity Audit Logging',
      ],
      upcomingModules: [
        { phase: 'Phase 2', title: 'Infrastructure Project & Budget Management' },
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
