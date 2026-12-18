import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Camera,
  FileText,
  Fingerprint,
  KeyRound,
  MapPin,
  Network,
  Radar,
  Satellite,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { OfficialPhotoVerifyCard } from '../../components/evidence/OfficialPhotoVerifyCard';
import { OfficialProgressUploadCard } from '../../components/evidence/OfficialProgressUploadCard';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

function formatTimestamp(iso) {
  if (!iso) return 'Not recorded';
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatShortDate(iso) {
  if (!iso) return 'Schedule unrecorded';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getStatusDotColor(status) {
  if (status === 'Completed' || status === 'Closed' || status === 'Approved') return 'bg-[#059669]';
  if (status === 'Flagged for Review') return 'bg-red-600';
  if (status === 'Delayed' || status === 'Pending Verification') return 'bg-amber-600';
  return 'bg-[#047857]';
}

export function RoleDashboardPage() {
  const { user } = useAuth();
  const { tx } = useLanguage();
  const isAdmin = user?.role === 'admin';
  const isOfficial = user?.role === 'official';
  const isDemoAdmin = isAdmin && Boolean(user?.isDemoAccount);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [selectedWorkId, setSelectedWorkId] = useState(null);

  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', user?._id],
    queryFn: async () => {
      const res = await api.get('/dashboard/overview');
      return res.data?.data;
    },
  });

  const adminQuery = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const res = await api.get('/admin/dashboard');
      return res.data?.data;
    },
    enabled: isAdmin,
  });

  const progressEvidenceQuery = useQuery({
    queryKey: ['admin-progress-evidence', user?.role],
    queryFn: async () => {
      const res = await api.get('/evidence');
      return res.data?.data?.records || [];
    },
    enabled: isAdmin || isOfficial,
  });

  if (overviewQuery.isLoading || (isAdmin && adminQuery.isLoading)) {
    return <LoadingState label="Loading live dashboard records..." />;
  }

  if (overviewQuery.isError) {
    return (
      <ErrorState
        title="Could not load workspace overview"
        message={getApiErrorMessage(overviewQuery.error)}
        onRetry={() => overviewQuery.refetch()}
      />
    );
  }

  if (isAdmin && adminQuery.isError) {
    return (
      <ErrorState
        title="Could not load administrator metrics"
        message={getApiErrorMessage(adminQuery.error)}
        onRetry={() => adminQuery.refetch()}
      />
    );
  }

  const overview = overviewQuery.data;
  const adminData = adminQuery.data;

  return (
    <div className="space-y-6 animate-settle">
      <div className="border border-[#D1FAE5] surface-emerald-frost p-6 rounded-2xl shadow-[0_14px_34px_-22px_rgba(3,54,36,0.18)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#033624]">
            {tx('Welcome,', 'स्वागत है,')} {user?.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#435A4F]">
            <RoleBadge role={user?.role} />
            <StatusBadge status={user?.accountStatus} />
            {user?.demoAccessId ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-[#D1FAE5] px-3 py-0.5 text-[11px] font-medium text-[#064E3B] shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" aria-hidden="true" />
                <span>ID: {user.demoAccessId}</span>
              </span>
            ) : null}
            {user?.department ? (
              <span>
                · {user.department}
                {user.designation ? `, ${user.designation}` : ''}
              </span>
            ) : (
              <span>· {overview?.phase?.current || tx('Nigrani Workspace', 'निगरानी कार्यक्षेत्र')}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {user?.role === 'official' || (isAdmin && !isDemoAdmin) ? (
            <Link
              to="/workspace/projects/new"
              className="inline-flex items-center gap-1.5 rounded-full surface-emerald-pill px-5 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
            >
              <span>{tx('Register Project', 'परियोजना जोड़ें')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/workspace/projects"
              className="inline-flex items-center gap-1.5 rounded-full surface-emerald-pill px-5 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
            >
              <span>{tx('GIS & Projects', 'GIS व परियोजनाएं')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            to="/workspace/site-dna"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-gradient-to-r from-[#ECFDF5] to-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors"
          >
            <Fingerprint className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <span>{tx('SiteDNA Biometrics', 'साइटडीएनए')}</span>
          </Link>
          {user?.role === 'auditor' || isAdmin ? (
            <Link
              to="/workspace/intelligence-graph"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-gradient-to-r from-[#ECFDF5] to-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors"
            >
              <Network className="h-4 w-4 text-[#047857]" aria-hidden="true" />
              <span>{tx('Intelligence Graph', 'साक्ष्य खुफिया ग्राफ़')}</span>
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              to="/workspace/drones"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#ECFDF5] transition-colors"
            >
              <Radar className="h-4 w-4 text-[#047857]" aria-hidden="true" />
              <span>{tx('Drone Connect', 'ड्रोन कनेक्ट')}</span>
            </Link>
          ) : null}
          {isAdmin || isOfficial ? (
            <button
              type="button"
              onClick={() => {
                setShowPhotoUpload(true);
                document
                  .getElementById(isOfficial ? 'official-progress-showcase' : 'admin-photo-showcase')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#033624] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] transition-colors cursor-pointer"
            >
              <Camera className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
              <span>
                {isOfficial
                  ? tx('Upload Progress', 'प्रगति अपलोड करें')
                  : tx('Upload Photo', 'फ़ोटो अपलोड करें')}
              </span>
            </button>
          ) : null}
          {isAdmin ? (
            <Link
              to="/admin/demo-users"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Access ID Studio</span>
            </Link>
          ) : null}
          {isAdmin && !isDemoAdmin ? (
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#ECFDF5] transition-colors"
            >
              <span>Manage Approvals</span>
            </Link>
          ) : null}
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#ECFDF5] transition-colors"
          >
            <span>Sessions ({overview?.activeSessionsCount ?? 0})</span>
          </Link>
        </div>
      </div>

      {isAdmin ? (
        <Link
          to="/admin/demo-users"
          className="group grid gap-0 overflow-hidden border border-emerald-950 surface-sidebar-emerald text-white rounded-2xl transition-all card-lift sm:grid-cols-[1fr_auto]"
        >
          <div className="p-5 sm:p-6">
            <span className="font-mono text-xs text-[#6EE7B7]">Role Access Studio</span>
            <h2 className="mt-1.5 font-editorial text-xl font-semibold text-white sm:text-2xl">
              Provision Citizen, Auditor &amp; Official profiles with shareable Access IDs
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/80">
              Issue temporary scoped profiles on demand and share direct sign-in Access IDs with
              assigned reviewers.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-emerald-800 bg-[#064E3B] px-5 py-4 text-sm font-semibold text-white sm:border-l sm:border-t-0 sm:px-6">
            <span>Open Access Studio</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </div>
        </Link>
      ) : null}

      {user?.role === 'citizen' || user?.role === 'auditor' ? (
        <Link
          to="/workspace/evidence"
          className="group grid gap-0 overflow-hidden border border-[#D1FAE5] bg-white rounded-2xl transition-all card-lift sm:grid-cols-[1fr_auto]"
        >
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 font-mono text-xs text-[#047857]">
              <Satellite className="h-4 w-4" aria-hidden="true" />
              <span>Satellite Orthophotos &amp; Geo-Tagged Inspection</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-[#092218]">
              Inspect satellite passes, GPS coordinates, and site photo integrity
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#435A4F]">
              Compare baseline and current aerial views with swipe sliders, verify geofence drift
              meters, and review EXIF/SHA-256 digests across seeded projects.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#DCE7E0] bg-[#ECFDF5] px-5 py-4 text-sm font-semibold text-[#064E3B] sm:border-l sm:border-t-0 sm:px-6">
            <span>Open Satellite Inspector</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </div>
        </Link>
      ) : null}

      {overview?.projectSummary ? (
        <section aria-label="Live infrastructure project and budget summary">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4 border border-emerald-950 surface-sidebar-emerald text-white p-5 rounded-2xl flex flex-col justify-between card-lift">
              <p className="font-mono text-xs text-emerald-200">Tracked Public Works</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {overview.projectSummary.totalProjects}
              </p>
              <p className="mt-1 text-xs text-emerald-100/80">
                {overview.projectSummary.completedProjects} completed ·{' '}
                {overview.projectSummary.ongoingProjects} active
              </p>
            </div>

            <div className="lg:col-span-5 border border-[#D1FAE5] surface-emerald-frost p-5 rounded-2xl grid grid-cols-2 gap-4 card-lift">
              <div>
                <p className="font-mono text-xs text-[#435A4F]">Sanctioned Funds</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#033624]">
                  {formatINR(overview.projectSummary.totalSanctionedBudget)}
                </p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Released: {formatINR(overview.projectSummary.totalFundsReleased)}
                </p>
              </div>
              <div className="border-l border-[#D1FAE5] pl-4">
                <p className="font-mono text-xs text-[#435A4F]">Reported Expenditure</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#047857]">
                  {formatINR(overview.projectSummary.totalReportedExpenditure)}
                </p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Awaiting verify: {overview.projectSummary.pendingVerificationProjects}
                </p>
              </div>
            </div>

            <div className="lg:col-span-3 border border-[#A7F3D0] surface-emerald-mist p-5 rounded-2xl card-lift">
              <p className="font-mono text-xs text-[#064E3B]">Audit Attention Queue</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#033624]">
                {overview.projectSummary.overdueProjects + overview.projectSummary.flaggedProjects}
              </p>
              <p className="mt-1 text-xs text-[#047857]">
                {overview.projectSummary.overdueProjects} overdue ·{' '}
                {overview.projectSummary.flaggedProjects} flagged
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {isAdmin || isOfficial ? (
        <section
          id={isOfficial ? 'official-progress-showcase' : 'admin-photo-showcase'}
          className="border border-[#A7F3D0] bg-white rounded-[4px] overflow-hidden"
        >
          <div className="border-b border-[#DCE7E0] bg-[#ECFDF5]/60 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#047857]">
                {isOfficial
                  ? tx('Work Progress Tracker & Field Photographs', 'कार्य प्रगति ट्रैकर व साइट फ़ोटो')
                  : tx('Progress Evidence Showcase & AI Verification', 'कार्य प्रगति फ़ोटो प्रदर्शन व AI सत्यापन')}
              </span>
              <h2 className="mt-0.5 font-display text-lg font-bold text-[#092218]">
                {isOfficial
                  ? tx(
                      'Upload work completion progress (%) with site photographs',
                      'प्रगति ट्रैक करने हेतु साइट फ़ोटो के साथ कार्य प्रतिशत अपलोड करें'
                    )
                  : tx(
                      'Upload site photographs to document physical project progress',
                      'परियोजना की वास्तविक प्रगति दिखाने के लिए साइट फ़ोटो अपलोड करें'
                    )}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPhotoUpload((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {showPhotoUpload
                    ? tx('Hide Upload Form', 'अपलोड फ़ॉर्म बंद करें')
                    : tx('Upload Progress Photo', 'प्रगति फ़ोटो अपलोड करें')}
                </span>
              </button>
              <Link
                to="/workspace/evidence"
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#DCE7E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#092218] hover:bg-[#F7FAF8]"
              >
                <Satellite className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                <span>
                  {isOfficial
                    ? tx('Full Progress Log', 'पूर्ण प्रगति लॉग')
                    : tx('Full Photo Inspector', 'पूर्ण फ़ोटो निरीक्षक')}
                </span>
              </Link>
            </div>
          </div>

          {showPhotoUpload ? (
            <div className="border-b border-[#DCE7E0] bg-[#F7FAF8] p-5">
              {isOfficial ? (
                <OfficialProgressUploadCard
                  onSaved={() => {
                    progressEvidenceQuery.refetch();
                    overviewQuery.refetch();
                  }}
                />
              ) : (
                <OfficialPhotoVerifyCard
                  onVerified={() => {
                    progressEvidenceQuery.refetch();
                    overviewQuery.refetch();
                  }}
                />
              )}
            </div>
          ) : null}

          <div className="p-5">
            {progressEvidenceQuery.isLoading ? (
              <LoadingState label={tx('Loading progress photos...', 'प्रगति फ़ोटो लोड हो रही हैं...')} />
            ) : (progressEvidenceQuery.data || []).length === 0 ? (
              <EmptyState
                title={tx('No progress photographs uploaded yet', 'अभी कोई प्रगति फ़ोटो अपलोड नहीं हुई है')}
                description={tx(
                  'Use Upload Progress Photo above to attach ground evidence and update visible progress.',
                  'प्रगति दिखाने के लिए ऊपर "प्रगति फ़ोटो अपलोड करें" बटन का उपयोग करें।'
                )}
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {(progressEvidenceQuery.data || []).slice(0, 6).map((item) => {
                  const prog = item.projectInfo?.physicalProgress ?? 0;
                  return (
                    <Link
                      key={item._id}
                      to={`/workspace/projects/${item.projectId}?tab=evidence`}
                      className="group border border-[#DCE7E0] bg-[#F7FAF8] rounded-[4px] overflow-hidden hover:border-[#047857] transition-colors flex flex-col justify-between"
                    >
                      <div className="relative aspect-[16/10] bg-[#033624] overflow-hidden">
                        <img
                          src={item.fieldPhoto?.imageUrl || item.satellitePass?.afterImageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                        <span className="absolute top-2.5 left-2.5 rounded-[3px] bg-[#033624]/90 border border-emerald-700 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                          {item.stage}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-2 bg-white flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#047857]">
                              {item.projectId}
                            </span>
                            {isOfficial ? (
                              <span className="font-mono text-[11px] font-semibold text-[#064E3B] rounded-[3px] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5">
                                {item.stage}
                              </span>
                            ) : (
                              <StatusBadge status={item.aiScreening?.verdict || 'Pending Review'} />
                            )}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-[#092218] line-clamp-1">
                            {item.title}
                          </p>
                          <p className="text-xs text-[#435A4F] line-clamp-1">
                            {item.projectInfo?.name || 'Registered Work'}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#DCE7E0]">
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#435A4F] mb-1">
                            <span>{tx('Project Progress', 'परियोजना प्रगति')}</span>
                            <span className="font-semibold text-[#047857]">{prog}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-[#DCE7E0] rounded-[2px] overflow-hidden">
                            <div
                              className="h-full bg-[#047857]"
                              style={{ width: `${Math.min(100, Math.max(0, prog))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {['auditor', 'admin'].includes(user?.role) && (overview?.highRiskQueue || []).length > 0 ? (
        <section className="bento-rise border border-[#D1FAE5] bg-gradient-to-br from-white via-[#F9FDFB] to-[#ECFDF5]/60 rounded-2xl overflow-hidden shadow-[0_12px_30px_-22px_rgba(3,54,36,0.16)]">
          <div className="border-b border-[#D1FAE5] bg-white/90 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#047857]">
                {tx(
                  'Stage 4 to Stage 5 · Priority Inspection & Accountability Queue',
                  'चरण 4 से चरण 5 · प्राथमिकता ऑडिट व कार्रवाई कतार'
                )}
              </span>
              <h2 className="font-editorial text-xl font-semibold text-[#033624]">
                {tx(
                  'Flagged & High-Risk Works Ranked by Risk Score',
                  'जोखिम स्कोर के आधार पर चिन्हित व उच्च जोखिम परियोजनाएं'
                )}
              </h2>
            </div>
            <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 font-mono text-xs font-semibold text-[#064E3B]">
              {overview.highRiskQueue.length} {tx('works flagged', 'कार्य समीक्षा में')}
            </span>
          </div>
          <div className="divide-y divide-[#E6F4EC]">
            {overview.highRiskQueue.slice(0, 5).map((item) => (
              <div
                key={item.projectId}
                className="px-6 py-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#ECFDF5]/45 transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#047857]">{item.projectId}</span>
                    <StatusBadge status={item.status} />
                    <span
                      className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-[3px] border ${
                        item.riskAssessment.riskScore >= 75
                          ? 'border-red-300 bg-red-50 text-[#991B1B]'
                          : 'border-amber-300 bg-amber-50 text-[#92400E]'
                      }`}
                    >
                      Risk {item.riskAssessment.riskScore}/100 ({item.riskAssessment.riskLevel})
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#092218] truncate">{item.name}</p>
                  <p className="font-mono text-[11px] text-[#435A4F]">
                    {item.district} · {item.riskAssessment.rulesTriggeredCount} rules triggered ·{' '}
                    {item.riskAssessment.openComplaintsCount} open complaints ·{' '}
                    {item.riskAssessment.openActionsCount} actions
                  </p>
                </div>
                <Link
                  to={`/workspace/projects/${item.projectId}?tab=audit-act`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46]"
                >
                  <span>{tx('Audit & Take Action', 'जांचें व कार्रवाई करें')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {user?.role !== 'citizen' &&
      ((overview?.pendingClarifications || []).length > 0 ||
        (overview?.openComplaints || []).length > 0) ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-6 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-[#DCE7E0] px-5 py-3.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#092218]">
                {tx('Open Auditor Clarifications & Orders', 'लंबित ऑडिटर स्पष्टीकरण व आदेश')}
              </h2>
              <span className="font-mono text-xs text-[#047857]">
                {(overview?.pendingClarifications || []).length} open
              </span>
            </div>
            {(overview?.pendingClarifications || []).length === 0 ? (
              <div className="p-4 text-xs text-[#435A4F]">
                {tx('No open clarification requests.', 'कोई लंबित स्पष्टीकरण नहीं।')}
              </div>
            ) : (
              <div className="divide-y divide-[#DCE7E0]">
                {overview.pendingClarifications.slice(0, 4).map((act) => (
                  <Link
                    key={act.actionId}
                    to={`/workspace/projects/${act.projectId}?tab=audit-act`}
                    className="block px-5 py-3 hover:bg-[#F7FAF8]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#047857]">
                        {act.actionId} · {act.projectId}
                      </span>
                      <StatusBadge status={act.status} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#092218]">{act.summary}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-[#DCE7E0] px-5 py-3.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#092218]">
                {tx('Active Citizen Complaints', 'सक्रिय नागरिक शिकायतें')}
              </h2>
              <span className="font-mono text-xs text-[#B45309]">
                {(overview?.openComplaints || []).length} active
              </span>
            </div>
            {(overview?.openComplaints || []).length === 0 ? (
              <div className="p-4 text-xs text-[#435A4F]">
                {tx('No active citizen complaints.', 'कोई सक्रिय नागरिक शिकायत नहीं।')}
              </div>
            ) : (
              <div className="divide-y divide-[#DCE7E0]">
                {overview.openComplaints.slice(0, 4).map((cmp) => (
                  <Link
                    key={cmp.complaintId}
                    to={`/workspace/projects/${cmp.projectId}?tab=audit-act`}
                    className="block px-5 py-3 hover:bg-[#F7FAF8]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#092218]">
                        {cmp.complaintId} · {cmp.projectId}
                      </span>
                      <StatusBadge status={cmp.status} />
                    </div>
                    <p className="mt-1 text-xs text-[#435A4F] line-clamp-1">{cmp.description}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {isAdmin && adminData ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5 border border-[#D1FAE5] bg-white rounded-2xl overflow-hidden card-lift">
            <div className="border-b border-[#D1FAE5] px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#033624]">
                Accounts by Role
              </h2>
              <Link
                to={isDemoAdmin ? '/admin/demo-users' : '/admin/users'}
                className="text-xs font-semibold text-[#047857]"
              >
                {isDemoAdmin ? 'Manage IDs' : 'View Directory'}
              </Link>
            </div>
            <div className="divide-y divide-[#E6F4EC]">
              {Object.entries(adminData.roleBreakdown).map(([roleKey, count]) => (
                <div key={roleKey} className="px-5 py-3.5 flex items-center justify-between">
                  <RoleBadge role={roleKey} />
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#033624]">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-7 border border-[#D1FAE5] bg-gradient-to-br from-white to-[#ECFDF5]/50 rounded-2xl overflow-hidden card-lift">
            <div className="border-b border-[#D1FAE5] px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#033624]">
                {isDemoAdmin ? 'Scoped Access Telemetry' : 'Pending Approval Queue'}
              </h2>
              {!isDemoAdmin ? (
                <Link to="/admin/users?status=pending" className="text-xs font-semibold text-[#047857]">
                  Review All
                </Link>
              ) : (
                <span className="font-mono text-xs text-[#047857]">
                  {adminData.counts.activeSessions} active sessions
                </span>
              )}
            </div>
            {isDemoAdmin ? (
              <div className="p-5 space-y-3 text-sm text-[#435A4F]">
                <p>
                  You are signed in with a scoped administrator access ID (
                  <code className="font-mono text-xs text-[#064E3B]">{user?.demoAccessId}</code>).
                  Live user approval tables are isolated to provisioned administrators; use{' '}
                  <Link to="/admin/demo-users" className="font-semibold text-[#047857] underline">
                    Access ID Studio
                  </Link>{' '}
                  to create and share reviewer accounts.
                </p>
              </div>
            ) : adminData.pendingAccounts.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No pending registrations"
                  description="All official and auditor accounts have been reviewed."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#DCE7E0]">
                {adminData.pendingAccounts.map((pendingUser) => (
                  <div
                    key={pendingUser._id}
                    className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#092218] truncate">
                        {pendingUser.name}
                      </p>
                      <p className="font-mono text-xs text-[#435A4F] truncate">
                        {pendingUser.email} · {pendingUser.department || 'No department'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <RoleBadge role={pendingUser.role} />
                      <Link
                        to="/admin/users"
                        className="rounded-[4px] border border-[#DCE7E0] px-2.5 py-1 text-xs font-medium text-[#092218] hover:bg-[#F7FAF8]"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="bento-rise bento-delay-1 card-lift lg:col-span-5 border border-[#D1FAE5] bg-gradient-to-br from-white to-[#ECFDF5]/60 p-6 rounded-2xl space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#033624]">
              Jurisdiction &amp; Identity Record
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#D1FAE5] pb-2">
                <dt className="text-[#435A4F]">{user?.demoAccessId ? 'Access ID' : 'Email'}</dt>
                <dd className="font-mono text-xs text-[#033624]">
                  {user?.demoAccessId || user?.email}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#D1FAE5] pb-2">
                <dt className="text-[#435A4F]">Email Verification</dt>
                <dd className="font-mono text-xs text-[#047857]">
                  {user?.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#D1FAE5] pb-2">
                <dt className="text-[#435A4F]">Assigned Districts</dt>
                <dd className="text-right text-[#033624]">
                  {user?.assignedDistricts?.length ? user.assignedDistricts.join(', ') : 'All public'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#D1FAE5] pb-2">
                <dt className="text-[#435A4F]">Assigned Panchayats</dt>
                <dd className="text-right text-[#033624]">
                  {user?.assignedPanchayats?.length ? user.assignedPanchayats.join(', ') : 'All public'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#435A4F]">Last Sign In</dt>
                <dd className="font-mono text-xs text-[#033624]">
                  {formatTimestamp(user?.lastLoginAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="bento-rise bento-delay-2 card-lift lg:col-span-7 border border-[#D1FAE5] bg-white p-6 rounded-2xl space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#033624]">
              Active Workspace Capabilities
            </h2>
            <div className="divide-y divide-[#E6F4EC] border border-[#D1FAE5] rounded-xl overflow-hidden">
              {(overview?.phase?.activeCapabilities || []).map((cap) => (
                <div key={cap} className="px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-[#F7FCF9] transition-colors">
                  <span className="text-sm font-medium text-[#033624]">{cap}</span>
                  <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs text-[#047857]">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {(() => {
        const recentWorks = overview?.recentProjects || [];
        const activeWork =
          recentWorks.find((item) => item.projectId === selectedWorkId) || recentWorks[0] || null;
        return (
          <section
            aria-label={tx('Active Panchayat Works Desk', 'सक्रिय पंचायत निर्माण पंजिका')}
            className="bento-rise rounded-2xl border border-[#D1FAE5] bg-gradient-to-br from-white via-[#F8FCF9] to-[#ECFDF5]/60 shadow-[0_14px_34px_-24px_rgba(3,54,36,0.16)] overflow-hidden"
          >
            <div className="border-b border-[#D1FAE5] bg-white/85 px-6 py-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#033624]">
                  {tx('Active Panchayat Works Desk', 'सक्रिय पंचायत निर्माण पंजिका')}
                </h2>
                <p className="mt-1 text-sm text-[#435A4F]">
                  {tx(
                    'Select a local infrastructure file to inspect funds drawn, ground completion, and inspection readiness.',
                    'स्वीकृत राशि, वास्तविक प्रगति और कार्य स्थिति देखने के लिए किसी भी परियोजना को चुनें।'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {recentWorks.length > 0 ? (
                  <span className="text-xs text-[#435A4F]">
                    {tx('Rajasthan Works Ledger', 'राजस्थान निर्माण पंजिका')}
                  </span>
                ) : null}
                <Link
                  to="/workspace/projects"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-white px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#ECFDF5] transition-colors"
                >
                  <span>{tx('Full Works Register', 'संपूर्ण पंजिका देखें')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {recentWorks.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title={tx('No projects registered yet', 'अभी कोई परियोजना दर्ज नहीं है')}
                  description={tx(
                    'Registered public infrastructure works will appear here once filed.',
                    'पंजीकृत सार्वजनिक निर्माण कार्य दर्ज होने के बाद यहाँ दिखेंगे।'
                  )}
                />
              </div>
            ) : (
              <div className="grid lg:grid-cols-12">
                <div
                  role="listbox"
                  aria-label={tx('Registered public works index', 'पंजीकृत कार्य सूची')}
                  className="lg:col-span-5 divide-y divide-[#E6F4EC] border-b lg:border-b-0 lg:border-r border-[#D1FAE5] bg-white"
                >
                  {recentWorks.map((proj) => {
                    const isSelected = activeWork?.projectId === proj.projectId;
                    return (
                      <button
                        key={proj._id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => setSelectedWorkId(proj.projectId)}
                        className={`w-full text-left px-5 py-4 transition-colors cursor-pointer border-l-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#047857] ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#ECFDF5] to-white border-l-[#047857]'
                            : 'border-l-transparent hover:bg-[#F5FBF8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-xs text-[#435A4F]">
                          <span className="truncate font-medium">
                            {proj.district} · {proj.gramPanchayat}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[#092218]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${getStatusDotColor(proj.status)}`}
                              aria-hidden="true"
                            />
                            {proj.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[15px] font-semibold leading-snug text-[#033624]">
                          {proj.name}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[#435A4F]">
                          <span className="font-mono text-[11px] text-[#047857]">
                            {proj.projectId} · {proj.category}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[#064E3B]">
                            {formatINR(proj.sanctionedBudget)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeWork ? (
                  <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between bg-gradient-to-br from-white via-[#F9FDFB] to-[#ECFDF5]/65">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {activeWork.district} · {activeWork.gramPanchayat} · {activeWork.category}
                          </span>
                        </span>
                        <StatusBadge status={activeWork.status} />
                      </div>

                      <h3 className="mt-3 font-editorial text-2xl sm:text-[26px] leading-tight font-semibold text-[#033624]">
                        {activeWork.name}
                      </h3>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#435A4F]">
                        <span className="font-mono font-medium text-[#064E3B]">
                          {activeWork.projectId}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                          <span>
                            {tx('Target:', 'लक्ष्य:')} {formatShortDate(activeWork.expectedCompletionDate)}
                          </span>
                          {activeWork.metrics?.isOverdue && activeWork.metrics?.delayDays > 0 ? (
                            <span className="font-semibold text-amber-800">
                              ({activeWork.metrics.delayDays}d overdue)
                            </span>
                          ) : null}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                          <span>
                            {activeWork.supportingDocuments?.length || 0}{' '}
                            {(activeWork.supportingDocuments?.length || 0) === 1
                              ? tx('supporting file', 'सहायक दस्तावेज़')
                              : tx('supporting files', 'सहायक दस्तावेज़')}
                          </span>
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D1FAE5] rounded-xl border border-[#D1FAE5] bg-white/90">
                        <div className="px-4 py-3">
                          <p className="text-[11px] font-medium text-[#435A4F]">
                            {tx('Remaining Balance', 'शेष बजट')}
                          </p>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#033624]">
                            {formatINR(activeWork.metrics?.remainingBudget ?? 0)}
                          </p>
                        </div>
                        <div className="px-4 py-3">
                          <p className="text-[11px] font-medium text-[#435A4F]">
                            {tx('Funds Released', 'जारी किस्त अनुपात')}
                          </p>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#047857]">
                            {activeWork.metrics?.fundReleasePct ?? 0}% {tx('of total', 'कुल का')}
                          </p>
                        </div>
                        <div className="px-4 py-3">
                          <p className="text-[11px] font-medium text-[#435A4F]">
                            {tx('Commenced', 'प्रारंभ तिथि')}
                          </p>
                          <p className="mt-1 font-mono text-sm font-medium text-[#092218]">
                            {formatShortDate(activeWork.startDate)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#D1FAE5] bg-white p-4">
                          <p className="text-xs font-medium text-[#435A4F]">
                            {tx('Funds Utilized of Sanctioned', 'स्वीकृत बजट का व्यय')}
                          </p>
                          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#033624]">
                            {formatINR(activeWork.reportedExpenditure)}
                            <span className="ml-1.5 text-xs font-normal text-[#435A4F]">
                              / {formatINR(activeWork.sanctionedBudget)}
                            </span>
                          </p>
                          <div className="mt-3 h-1.5 w-full rounded-full bg-[#ECFDF5] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#047857] transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, activeWork.metrics?.budgetUtilizationPct || 0)
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-[#435A4F]">
                            {activeWork.metrics?.budgetUtilizationPct ?? 0}% {tx('drawn', 'खर्च')} ·{' '}
                            {tx('Released', 'जारी')} {formatINR(activeWork.fundsReleased)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#D1FAE5] bg-white p-4">
                          <p className="text-xs font-medium text-[#435A4F]">
                            {tx('Reported Physical Completion', 'दर्ज भौतिक प्रगति')}
                          </p>
                          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#047857]">
                            {activeWork.physicalProgress ?? 0}%
                          </p>
                          <div className="mt-3 h-1.5 w-full rounded-full bg-[#ECFDF5] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#059669] transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, activeWork.physicalProgress || 0)
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-[#435A4F]">
                            {(activeWork.metrics?.expenditureProgressGapPct ?? 0) > 20
                              ? tx(
                                  `Spend runs ${activeWork.metrics.expenditureProgressGapPct}% ahead of site work`,
                                  `व्यय निर्माण प्रगति से ${activeWork.metrics.expenditureProgressGapPct}% आगे है`
                                )
                              : tx(
                                  'Spend aligns within expected stage tolerance',
                                  'व्यय और कार्य प्रगति सामान्य अनुपात में हैं'
                                )}
                          </p>
                        </div>
                      </div>

                      {(activeWork.riskAssessment?.rulesTriggeredCount > 0 ||
                        activeWork.riskAssessment?.openComplaintsCount > 0) && (
                        <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-white/90 px-4 py-3 text-xs text-[#064E3B] flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {tx('Field Review Note:', 'क्षेत्रीय समीक्षा टिप्पणी:')}{' '}
                            <strong>
                              Risk {activeWork.riskAssessment.riskScore}/100 (
                              {activeWork.riskAssessment.riskLevel})
                            </strong>{' '}
                            · {activeWork.riskAssessment.rulesTriggeredCount}{' '}
                            {tx('checks flagged', 'नियम चिह्नित')} ·{' '}
                            {activeWork.riskAssessment.openComplaintsCount}{' '}
                            {tx('open citizen complaints', 'खुली शिकायतें')}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 pt-5 border-t border-[#D1FAE5] flex flex-wrap items-center justify-between gap-3">
                      <Link
                        to={`/workspace/projects/${activeWork.projectId}`}
                        className="inline-flex items-center gap-2 rounded-full surface-emerald-pill px-5 py-2 text-xs font-semibold text-white transition-transform active:scale-[0.985]"
                      >
                        <span>{tx('Open Complete Work File', 'पूर्ण कार्य फ़ाइल खोलें')}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      {['auditor', 'admin'].includes(user?.role) ? (
                        <Link
                          to={`/workspace/intelligence-graph?projectId=${activeWork.projectId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] hover:text-[#033624] transition-colors"
                        >
                          <Network className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tx('Trace in Intelligence Graph', 'ग्राफ़ में जांचें')}</span>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        );
      })()}
    </div>
  );
}
