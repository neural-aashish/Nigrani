import { computeProjectMetrics } from './projectLifecycle.service.js';

/**
 * Deterministic Stage 4 Risk Intelligence & 5-Stage Lifecycle Evaluator.
 * Connects approved financials, expenditure vs physical progress, AI evidence screening,
 * metadata/GPS drift, missing documentation, and active citizen complaints.
 */
export function computeProjectRiskProfile(
  project,
  evidenceList = [],
  complaintsList = [],
  actionsList = []
) {
  const metrics = project.metrics || computeProjectMetrics(project);
  const rules = [];
  let score = 8;

  const sanctioned = Number(project.sanctionedBudget) || 0;
  const released = Number(project.fundsReleased) || 0;
  const expenditure = Number(project.reportedExpenditure) || 0;
  const progress = Number(project.physicalProgress) || 0;

  // Rule 1: Financial overrun against sanctioned budget or released tranches
  if (sanctioned > 0 && expenditure > sanctioned) {
    const excessPct = Math.round(((expenditure - sanctioned) / sanctioned) * 100);
    score += 32;
    rules.push({
      code: 'FIN_SANCTION_OVERRUN',
      severity: 'Critical',
      category: 'Financial',
      points: 32,
      message: `Reported expenditure exceeds sanctioned budget by ${excessPct}% (INR ${Math.round(expenditure - sanctioned).toLocaleString('en-IN')}).`,
    });
  } else if (released > 0 && expenditure > released) {
    score += 22;
    rules.push({
      code: 'FIN_RELEASE_EXCEEDED',
      severity: 'High',
      category: 'Financial',
      points: 22,
      message: `Reported expenditure (INR ${expenditure.toLocaleString('en-IN')}) exceeds cumulative treasury releases (INR ${released.toLocaleString('en-IN')}).`,
    });
  }

  // Rule 2: Disproportionate expenditure relative to physical work completion
  if (metrics.expenditureProgressGapPct >= 40) {
    score += 34;
    rules.push({
      code: 'FIN_PROGRESS_SEVERE_GAP',
      severity: 'Critical',
      category: 'Financial',
      points: 34,
      message: `Budget spend (${metrics.budgetUtilizationPct}%) is +${metrics.expenditureProgressGapPct} points ahead of verified physical progress (${progress}%).`,
    });
  } else if (metrics.expenditureProgressGapPct >= 25) {
    score += 24;
    rules.push({
      code: 'FIN_PROGRESS_VARIANCE',
      severity: 'High',
      category: 'Financial',
      points: 24,
      message: `Spending outpaces physical progress by ${metrics.expenditureProgressGapPct}% (${metrics.budgetUtilizationPct}% spent vs ${progress}% completed).`,
    });
  }

  // Rule 3: Duplicate / tampered ground evidence detected by AI
  const duplicateRecords = evidenceList.filter(
    (ev) => ev?.aiScreening?.duplicateMatchFound || ev?.aiScreening?.verdict === 'Duplicate Detected'
  );
  if (duplicateRecords.length > 0) {
    score += 34;
    rules.push({
      code: 'EV_DUPLICATE_IMAGE',
      severity: 'Critical',
      category: 'AI Verification',
      points: 34,
      message: `${duplicateRecords.length} ground photograph record(s) matched existing submissions via SHA-256 / pHash duplicate scan.`,
    });
  }

  // Rule 4: GPS drift / metadata mismatch or low visual structural quality
  const driftRecords = evidenceList.filter(
    (ev) =>
      ev?.aiScreening?.verdict === 'Coordinate Drift' ||
      Number(ev?.fieldPhoto?.gpsDriftMeters || 0) > 100
  );
  if (driftRecords.length > 0) {
    score += 20;
    rules.push({
      code: 'EV_GPS_DRIFT',
      severity: 'High',
      category: 'Geolocation',
      points: 20,
      message: `${driftRecords.length} site photo(s) captured more than 100 m away from registered Panchayat centroid.`,
    });
  }

  const qualityMismatch = evidenceList.filter((ev) =>
    ['Blurry / Low Quality', 'Progress Mismatch'].includes(ev?.aiScreening?.verdict)
  );
  if (qualityMismatch.length > 0) {
    score += 18;
    rules.push({
      code: 'EV_VISUAL_MISMATCH',
      severity: 'Medium',
      category: 'AI Verification',
      points: 18,
      message: `${qualityMismatch.length} photo(s) flagged for blurry capture, low edge detail, or minimal before/after change.`,
    });
  }

  // Rule 5: Missing ground evidence despite expenditure or active execution
  const docCount = Array.isArray(project.supportingDocuments)
    ? project.supportingDocuments.length
    : 0;
  const activeExecution = ['In Progress', 'Delayed', 'Pending Verification', 'Completed', 'Flagged for Review'].includes(
    project.status
  );
  if ((expenditure > 0 || activeExecution) && evidenceList.length === 0) {
    score += 18;
    rules.push({
      code: 'EV_MISSING_PHOTOS',
      severity: 'Medium',
      category: 'Evidence Gap',
      points: 18,
      message: 'No geo-tagged field photographs uploaded yet despite active work status or reported spend.',
    });
  }
  if (expenditure > 0 && docCount === 0) {
    score += 10;
    rules.push({
      code: 'DOC_MISSING_LEDGER_PROOF',
      severity: 'Low',
      category: 'Documentation',
      points: 10,
      message: 'No supporting measurement books, work orders, or inspection bills attached.',
    });
  }

  // Rule 6: Schedule delay & open citizen grievances
  if (metrics.isOverdue || project.status === 'Delayed') {
    score += 12;
    rules.push({
      code: 'SCH_DEADLINE_OVERDUE',
      severity: 'Medium',
      category: 'Schedule',
      points: 12,
      message: metrics.isOverdue
        ? `Project exceeded scheduled completion deadline by ${metrics.delayDays} day(s).`
        : 'Project lifecycle is marked Delayed.',
    });
  }

  const openComplaints = complaintsList.filter((c) =>
    ['Open', 'Under Investigation'].includes(c.status)
  );
  if (openComplaints.length > 0) {
    const pts = Math.min(20, openComplaints.length * 10);
    score += pts;
    rules.push({
      code: 'CIT_OPEN_COMPLAINTS',
      severity: openComplaints.length >= 2 ? 'High' : 'Medium',
      category: 'Citizen Grievance',
      points: pts,
      message: `${openComplaints.length} active citizen complaint(s) awaiting verification or corrective action.`,
    });
  }

  const flaggedByStatus = project.status === 'Flagged for Review';
  const flaggedByEvidence = evidenceList.some((ev) => ev?.auditorReview?.status === 'Flagged');

  score = Math.min(100, Math.max(0, Math.round(score)));
  const riskLevel =
    score >= 75
      ? 'Critical'
      : score >= 50
        ? 'High'
        : score >= 28
          ? 'Medium'
          : 'Low';

  const needsInspection =
    score >= 50 || flaggedByStatus || flaggedByEvidence || openComplaints.length > 0;

  const verifiedEvidenceCount = evidenceList.filter(
    (ev) => ev?.aiScreening?.verdict === 'Verified Match' || ev?.auditorReview?.status === 'Verified'
  ).length;
  const openActionsCount = actionsList.filter((a) => a.status !== 'Resolved').length;

  const stages = {
    register: {
      completed: Boolean(project.projectId),
      detail: `${project.projectId} · ${project.district}`,
    },
    capture: {
      completed: evidenceList.length > 0 || docCount > 0,
      photoCount: evidenceList.length,
      documentCount: docCount,
    },
    verify: {
      completed: evidenceList.length > 0,
      hasWarnings: duplicateRecords.length > 0 || driftRecords.length > 0 || qualityMismatch.length > 0,
      verifiedCount: verifiedEvidenceCount,
    },
    audit: {
      completed: true,
      riskScore: score,
      riskLevel,
      rulesTriggered: rules.length,
    },
    act: {
      completed:
        actionsList.length > 0 || openComplaints.length > 0 || flaggedByStatus || project.status === 'Completed',
      openActionsCount,
      openComplaintsCount: openComplaints.length,
      needsInspection,
    },
  };

  return {
    riskScore: score,
    riskLevel,
    needsInspection,
    rulesTriggeredCount: rules.length,
    rules,
    evidenceCount: evidenceList.length,
    documentCount: docCount,
    flaggedEvidenceCount: duplicateRecords.length + driftRecords.length + qualityMismatch.length,
    openComplaintsCount: openComplaints.length,
    openActionsCount,
    stages,
  };
}
