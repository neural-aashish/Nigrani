const STATUS_STYLES = {
  active: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  pending: 'border-amber-200 bg-amber-50 text-[#B45309]',
  suspended: 'border-red-200 bg-red-50 text-[#B91C1C]',
  rejected: 'border-[#DCE7E0] bg-[#F2F6F4] text-[#435A4F]',
  connected: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  reachable: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  unreachable: 'border-amber-200 bg-amber-50 text-[#B45309]',
  degraded: 'border-amber-200 bg-amber-50 text-[#B45309]',
  disconnected: 'border-red-200 bg-red-50 text-[#B91C1C]',
  draft: 'border-[#DCE7E0] bg-[#F2F6F4] text-[#435A4F]',
  submitted: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]',
  approved: 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]',
  'not started': 'border-[#DCE7E0] bg-white text-[#435A4F]',
  'in progress': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  delayed: 'border-amber-300 bg-amber-50 text-[#B45309]',
  'pending verification': 'border-amber-200 bg-amber-50 text-[#92400E]',
  completed: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  'flagged for review': 'border-red-300 bg-red-50 text-[#B91C1C]',
  closed: 'border-[#033624] bg-[#064E3B] text-white',
  verified: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  'verified match': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  flagged: 'border-red-300 bg-red-50 text-[#B91C1C]',
  'progress mismatch': 'border-red-300 bg-red-50 text-[#B91C1C]',
  'coordinate drift': 'border-amber-300 bg-amber-50 text-[#B45309]',
  unreviewed: 'border-[#DCE7E0] bg-[#F7FAF8] text-[#435A4F]',
};

const ROLE_STYLES = {
  admin: 'border-[#033624] bg-[#064E3B] text-white',
  auditor: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]',
  official: 'border-[#C4D8CE] bg-[#F2F8F5] text-[#092218]',
  citizen: 'border-[#DCE7E0] bg-white text-[#435A4F]',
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
  const classes = STATUS_STYLES[key] || 'border-[#DCE7E0] bg-[#F7FAF8] text-[#435A4F]';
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
  const classes = ROLE_STYLES[key] || 'border-[#DCE7E0] bg-[#F7FAF8] text-[#435A4F]';
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-xs font-medium ${classes}`}
    >
      {ROLE_LABELS[key] || role}
    </span>
  );
}

export function DemoBadge({ label = 'Demonstration Data' }) {
  return (
    <span className="inline-flex items-center rounded-[3px] border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#92400E]">
      {label}
    </span>
  );
}
