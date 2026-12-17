export const STATUS_TRANSITIONS = {
  Draft: [
    { to: 'Submitted', roles: ['official', 'admin'] },
  ],
  Submitted: [
    { to: 'Approved', roles: ['admin', 'auditor'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
    { to: 'Draft', roles: ['official', 'auditor', 'admin'] },
  ],
  Approved: [
    { to: 'Not Started', roles: ['official', 'admin'] },
    { to: 'In Progress', roles: ['official', 'admin'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
  ],
  'Not Started': [
    { to: 'In Progress', roles: ['official', 'admin'] },
    { to: 'Delayed', roles: ['official', 'auditor', 'admin'] },
  ],
  'In Progress': [
    { to: 'Delayed', roles: ['official', 'auditor', 'admin'] },
    { to: 'Pending Verification', roles: ['official', 'admin'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
  ],
  Delayed: [
    { to: 'In Progress', roles: ['official', 'admin'] },
    { to: 'Pending Verification', roles: ['official', 'admin'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
  ],
  'Pending Verification': [
    { to: 'Completed', roles: ['auditor', 'admin'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
    { to: 'In Progress', roles: ['auditor', 'admin'] },
  ],
  'Flagged for Review': [
    { to: 'In Progress', roles: ['auditor', 'admin'] },
    { to: 'Pending Verification', roles: ['auditor', 'admin'] },
    { to: 'Completed', roles: ['auditor', 'admin'] },
    { to: 'Closed', roles: ['auditor', 'admin'] },
  ],
  Completed: [
    { to: 'Closed', roles: ['auditor', 'admin'] },
    { to: 'Flagged for Review', roles: ['auditor', 'admin'] },
  ],
  Closed: [
    { to: 'Flagged for Review', roles: ['admin'] },
  ],
};

export function getAllowedNextStatuses(currentStatus, userRole) {
  if (!userRole) return [];
  const rules = STATUS_TRANSITIONS[currentStatus] || [];
  return rules.filter((rule) => rule.roles.includes(userRole)).map((rule) => rule.to);
}

export function canTransitionStatus(fromStatus, toStatus, userRole) {
  const rules = STATUS_TRANSITIONS[fromStatus] || [];
  const matched = rules.find((rule) => rule.to === toStatus);
  if (!matched) {
    return {
      allowed: false,
      code: 'INVALID_STATUS_TRANSITION',
      message: `Cannot transition project from '${fromStatus}' to '${toStatus}'.`,
    };
  }
  if (!matched.roles.includes(userRole)) {
    return {
      allowed: false,
      code: 'ROLE_TRANSITION_FORBIDDEN',
      message: `Role '${userRole}' is not permitted to transition a project from '${fromStatus}' to '${toStatus}'.`,
    };
  }
  return { allowed: true };
}

function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function computeProjectMetrics(project) {
  const sanctioned = Number(project.sanctionedBudget) || 0;
  const released = Number(project.fundsReleased) || 0;
  const expenditure = Number(project.reportedExpenditure) || 0;
  const physicalProgress = Number(project.physicalProgress) || 0;

  const budgetUtilizationPct = sanctioned > 0 ? round2((expenditure / sanctioned) * 100) : 0;
  const fundReleasePct = sanctioned > 0 ? round2((released / sanctioned) * 100) : 0;
  const fundReleaseUtilizationPct = released > 0 ? round2((expenditure / released) * 100) : 0;
  const remainingBudget = sanctioned - expenditure;

  const now = new Date();
  const start = project.startDate ? new Date(project.startDate) : now;
  const expectedEnd = project.expectedCompletionDate ? new Date(project.expectedCompletionDate) : now;
  const actualEnd = project.actualCompletionDate ? new Date(project.actualCompletionDate) : null;

  const msPerDay = 24 * 60 * 60 * 1000;
  const plannedDurationDays = Math.max(1, Math.round((expectedEnd - start) / msPerDay));
  const referenceEnd = actualEnd || now;
  const elapsedDays = Math.max(0, Math.round((referenceEnd - start) / msPerDay));
  const expectedSchedulePct = round2(Math.min(100, Math.max(0, (elapsedDays / plannedDurationDays) * 100)));

  const terminalStatuses = new Set(['Completed', 'Closed']);
  const isOverdue = !terminalStatuses.has(project.status) && expectedEnd < now;

  let delayDays = 0;
  if (isOverdue) {
    delayDays = Math.max(1, Math.ceil((now - expectedEnd) / msPerDay));
  } else if (actualEnd && actualEnd > expectedEnd) {
    delayDays = Math.max(1, Math.ceil((actualEnd - expectedEnd) / msPerDay));
  }

  const expenditureProgressGapPct = round2(budgetUtilizationPct - physicalProgress);

  return {
    budgetUtilizationPct,
    remainingBudget,
    fundReleasePct,
    fundReleaseUtilizationPct,
    plannedDurationDays,
    elapsedDays,
    expectedSchedulePct,
    isOverdue,
    delayDays,
    expenditureProgressGapPct,
    budgetOverrun: expenditure > sanctioned,
    expenditureExceedsReleased: expenditure > released,
  };
}
