const STATUS_STYLES = {
  active: 'border-emerald-200 bg-emerald-50 text-[#16A34A]',
  pending: 'border-amber-200 bg-amber-50 text-[#B45309]',
  suspended: 'border-red-200 bg-red-50 text-[#DC2626]',
  rejected: 'border-slate-300 bg-slate-100 text-slate-700',
  connected: 'border-emerald-200 bg-emerald-50 text-[#16A34A]',
  reachable: 'border-emerald-200 bg-emerald-50 text-[#16A34A]',
  unreachable: 'border-amber-200 bg-amber-50 text-[#B45309]',
  degraded: 'border-amber-200 bg-amber-50 text-[#B45309]',
  disconnected: 'border-red-200 bg-red-50 text-[#DC2626]',
  draft: 'border-slate-300 bg-slate-100 text-slate-700',
  submitted: 'border-emerald-200 bg-emerald-50 text-[#047857]',
  approved: 'border-sky-200 bg-sky-50 text-sky-800',
  'not started': 'border-slate-300 bg-white text-slate-700',
  'in progress': 'border-emerald-200 bg-emerald-50 text-[#059669]',
  delayed: 'border-amber-300 bg-amber-50 text-[#B45309]',
  'pending verification': 'border-indigo-200 bg-indigo-50 text-indigo-800',
  completed: 'border-emerald-200 bg-emerald-50 text-[#16A34A]',
  'flagged for review': 'border-red-300 bg-red-50 text-[#DC2626]',
  closed: 'border-slate-800 bg-[#044E31] text-white',
};

const ROLE_STYLES = {
  admin: 'border-slate-800 bg-[#044E31] text-white',
  auditor: 'border-emerald-200 bg-emerald-50 text-[#047857]',
  official: 'border-slate-300 bg-slate-100 text-slate-800',
  citizen: 'border-slate-200 bg-white text-slate-700',
};

const STATUS_LABELS = {
  active: 'Active',
  pending: 'Pending Approval',
  suspended: 'Suspended',
  rejected: 'Rejected',
  connected: 'Connected',
  reachable: 'Reachable',
  unreachable: 'Standby',
  degraded: 'Degraded',
  disconnected: 'Disconnected',
};

const ROLE_LABELS = {
  admin: 'Administrator',
  auditor: 'Auditor',
  official: 'Government Official',
  citizen: 'Citizen',
};

export function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const classes = STATUS_STYLES[key] || 'border-slate-200 bg-slate-50 text-slate-700';
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-xs font-medium ${classes}`}
    >
      {STATUS_LABELS[key] || status}
    </span>
  );
}

export function RoleBadge({ role }) {
  const key = String(role || '').toLowerCase();
  const classes = ROLE_STYLES[key] || 'border-slate-200 bg-slate-50 text-slate-700';
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-xs font-medium ${classes}`}
    >
      {ROLE_LABELS[key] || role}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center rounded-[3px] border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#92400E]">
      DEMONSTRATION DATA
    </span>
  );
}
