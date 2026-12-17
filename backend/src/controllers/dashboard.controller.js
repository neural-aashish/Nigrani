import { ActivityLog } from '../models/ActivityLog.js';
import { AuditAction } from '../models/AuditAction.js';
import { Complaint } from '../models/Complaint.js';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Project } from '../models/Project.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { computeProjectMetrics } from '../services/projectLifecycle.service.js';
import { computeProjectRiskProfile } from '../services/projectRisk.service.js';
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
    allVisibleProjects,
    allEvidence,
    allComplaints,
    allActions,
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
        'projectId name category district gramPanchayat status sanctionedBudget fundsReleased reportedExpenditure physicalProgress startDate expectedCompletionDate supportingDocuments isDemoData'
      )
      .lean(),
    req.user.role === 'official'
      ? Project.countDocuments({ createdBy: req.user._id })
      : Promise.resolve(0),
    req.user.role === 'auditor'
      ? Project.countDocuments({ assignedAuditor: req.user._id })
      : Promise.resolve(0),
    Project.find(visibilityMatch)
      .select(
        'projectId name district gramPanchayat department status sanctionedBudget fundsReleased reportedExpenditure physicalProgress startDate expectedCompletionDate supportingDocuments isDemoData'
      )
      .lean(),
    GeoEvidence.find({})
      .select('projectId stage aiScreening auditorReview fieldPhoto.gpsDriftMeters')
      .lean(),
    Complaint.find({}).sort({ createdAt: -1 }).limit(50).lean(),
    AuditAction.find({}).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  const evByProject = new Map();
  for (const ev of allEvidence) {
    const arr = evByProject.get(ev.projectId) || [];
    arr.push(ev);
    evByProject.set(ev.projectId, arr);
  }
  const cmpByProject = new Map();
  for (const cmp of allComplaints) {
    const arr = cmpByProject.get(cmp.projectId) || [];
    arr.push(cmp);
    cmpByProject.set(cmp.projectId, arr);
  }
  const actByProject = new Map();
  for (const act of allActions) {
    const arr = actByProject.get(act.projectId) || [];
    arr.push(act);
    actByProject.set(act.projectId, arr);
  }

  const scoredQueue = allVisibleProjects
    .map((p) => {
      const risk = computeProjectRiskProfile(
        p,
        evByProject.get(p.projectId) || [],
        cmpByProject.get(p.projectId) || [],
        actByProject.get(p.projectId) || []
      );
      return {
        projectId: p.projectId,
        name: p.name,
        district: p.district,
        gramPanchayat: p.gramPanchayat,
        department: p.department,
        status: p.status,
        sanctionedBudget: p.sanctionedBudget,
        reportedExpenditure: p.reportedExpenditure,
        physicalProgress: p.physicalProgress,
        riskAssessment: risk,
      };
    })
    .filter((item) => item.riskAssessment.needsInspection || item.riskAssessment.riskScore >= 28)
    .sort((a, b) => b.riskAssessment.riskScore - a.riskAssessment.riskScore);

  const openComplaints = allComplaints
    .filter((c) => ['Open', 'Under Investigation'].includes(c.status))
    .slice(0, 8)
    .map(({ citizenContact, ...rest }) => rest);

  const pendingClarifications = allActions
    .filter((a) => a.status !== 'Resolved')
    .slice(0, 8);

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

  const highRiskProjects = scoredQueue.filter((item) => item.riskAssessment.riskScore >= 50).length;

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
      highRiskProjects,
      openComplaintsCount: openComplaints.length,
      pendingClarificationsCount: pendingClarifications.length,
      totalSanctionedBudget,
      totalFundsReleased,
      totalReportedExpenditure,
      myProjectsCount,
      assignedProjectsCount,
    },
    recentProjects: recentProjects.map((p) => ({
      ...p,
      metrics: computeProjectMetrics(p),
      riskAssessment: computeProjectRiskProfile(
        p,
        evByProject.get(p.projectId) || [],
        cmpByProject.get(p.projectId) || [],
        actByProject.get(p.projectId) || []
      ),
    })),
    highRiskQueue: scoredQueue.slice(0, 10),
    openComplaints,
    pendingClarifications,
    phase: {
      current: 'Nigrani 5-Stage Accountability Pipeline Active',
      activeCapabilities: [
        'Stage 1: Digital Project Registration & Ledger Identity',
        'Stage 2: Geo-Tagged Photo & Supporting Document Capture',
        'Stage 3: AI Duplicate, EXIF Metadata & Before/After Diff Verification',
        'Stage 4: Financial Rules & Automated Risk Score Engine (0-100)',
        'Stage 5: Auditor Investigation, Clarifications & Citizen Complaints',
      ],
      upcomingModules: [],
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
