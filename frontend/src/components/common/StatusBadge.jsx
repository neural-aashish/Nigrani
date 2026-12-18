import { useLanguage } from '../../context/LanguageContext';

const STATUS_STYLES = {
  active: 'border-[#D1FAE5] bg-[#ECFDF5]/80 text-[#065F46]',
  pending: 'border-[#DCE7E0] bg-white text-[#435A4F]',
  suspended: 'border-red-200 bg-red-50/70 text-[#991B1B]',
  rejected: 'border-[#DCE7E0] bg-[#F4F7F5] text-[#435A4F]',
  connected: 'border-[#D1FAE5] bg-[#ECFDF5]/80 text-[#065F46]',
  reachable: 'border-[#D1FAE5] bg-[#ECFDF5]/80 text-[#065F46]',
  unreachable: 'border-[#DCE7E0] bg-white text-[#435A4F]',
  degraded: 'border-[#DCE7E0] bg-white text-[#92400E]',
  disconnected: 'border-red-200 bg-red-50/70 text-[#991B1B]',
  draft: 'border-[#DCE7E0] bg-[#F4F7F5] text-[#435A4F]',
  submitted: 'border-[#D1FAE5] bg-white text-[#064E3B]',
  approved: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  'not started': 'border-[#DCE7E0] bg-white text-[#435A4F]',
  'in progress': 'border-[#D1FAE5] bg-[#ECFDF5]/80 text-[#047857]',
  delayed: 'border-[#DCE7E0] bg-white text-[#92400E]',
  'pending verification': 'border-[#DCE7E0] bg-white text-[#92400E]',
  completed: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  'flagged for review': 'border-red-200 bg-red-50/70 text-[#991B1B]',
  closed: 'border-[#033624] bg-[#033624] text-white',
  verified: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  'verified match': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  flagged: 'border-red-200 bg-red-50/70 text-[#991B1B]',
  'duplicate detected': 'border-red-200 bg-red-50/80 text-[#991B1B]',
  'blurry / low quality': 'border-[#DCE7E0] bg-white text-[#92400E]',
  'progress mismatch': 'border-red-200 bg-red-50/70 text-[#991B1B]',
  'coordinate drift': 'border-[#DCE7E0] bg-white text-[#92400E]',
  unreviewed: 'border-[#DCE7E0] bg-white text-[#435A4F]',
  open: 'border-[#DCE7E0] bg-white text-[#92400E]',
  'under investigation': 'border-[#DCE7E0] bg-white text-[#92400E]',
  'awaiting official response': 'border-red-200 bg-red-50/70 text-[#991B1B]',
  'official responded': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  'action taken': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  resolved: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
  dismissed: 'border-[#DCE7E0] bg-[#F4F7F5] text-[#435A4F]',
};

const STATUS_DOTS = {
  active: 'bg-[#059669]',
  connected: 'bg-[#059669]',
  reachable: 'bg-[#059669]',
  approved: 'bg-[#059669]',
  'in progress': 'bg-[#10B981]',
  completed: 'bg-[#059669]',
  verified: 'bg-[#059669]',
  'verified match': 'bg-[#059669]',
  resolved: 'bg-[#059669]',
  'official responded': 'bg-[#059669]',
  'action taken': 'bg-[#059669]',
  closed: 'bg-[#6EE7B7]',
  submitted: 'bg-[#34D399]',
  pending: 'bg-amber-500',
  delayed: 'bg-amber-500',
  'pending verification': 'bg-amber-500',
  open: 'bg-amber-500',
  'under investigation': 'bg-amber-500',
  degraded: 'bg-amber-500',
  'blurry / low quality': 'bg-amber-500',
  'coordinate drift': 'bg-amber-500',
  suspended: 'bg-red-500',
  disconnected: 'bg-red-500',
  'flagged for review': 'bg-red-500',
  flagged: 'bg-red-500',
  'duplicate detected': 'bg-red-600',
  'progress mismatch': 'bg-red-500',
  'awaiting official response': 'bg-red-500',
};

const ROLE_STYLES = {
  admin: 'border-[#033624] bg-[#033624] text-white',
  auditor: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]',
  official: 'border-[#D1FAE5] bg-white text-[#064E3B]',
  citizen: 'border-[#D1FAE5] bg-white text-[#435A4F]',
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
  const { translateStatus } = useLanguage();
  const key = String(status || '').toLowerCase();
  const classes = STATUS_STYLES[key] || 'border-[#DCE7E0] bg-white text-[#435A4F]';
  const dotColor = STATUS_DOTS[key] || 'bg-[#94A3B8]';
  const rawLabel = STATUS_LABELS[key] || status;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
      <span>
        {translateStatus(key === 'active' || key === 'pending' || key === 'suspended' || key === 'rejected' ? key : rawLabel)}
      </span>
    </span>
  );
}

export function RoleBadge({ role }) {
  const { translateStatus, lang } = useLanguage();
  const key = String(role || '').toLowerCase();
  const classes = ROLE_STYLES[key] || 'border-[#DCE7E0] bg-white text-[#435A4F]';
  const enLabel = ROLE_LABELS[key] || role;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${classes}`}
    >
      {lang === 'hi' ? translateStatus(key) : enLabel}
    </span>
  );
}

export function DemoBadge() {
  return null;
}
