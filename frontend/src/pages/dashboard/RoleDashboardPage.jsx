import { useQuery } from '@tanstack/react-query';
import { ArrowRight, KeyRound, Radar, Satellite } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge, RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

function formatTimestamp(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function RoleDashboardPage() {
  const { user } = useAuth();
  const { tx } = useLanguage();
  const isAdmin = user?.role === 'admin';
  const isDemoAdmin = isAdmin && Boolean(user?.isDemoAccount);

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
      <div className="border border-[#DCE7E0] bg-white p-6 rounded-[4px] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#092218]">
              {tx('Welcome,', 'स्वागत है,')} {user?.name}
            </h1>
            <RoleBadge role={user?.role} />
            <StatusBadge status={user?.accountStatus} />
            {user?.demoAccessId ? <DemoBadge label={user.demoAccessId} /> : null}
          </div>
          <p className="mt-1.5 text-sm text-[#435A4F]">
            {user?.department
              ? `${user.department}${user.designation ? ` — ${user.designation}` : ''}`
              : overview?.phase?.current || tx('Nigrani Workspace', 'निगरानी कार्यक्षेत्र')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {user?.role === 'official' || (isAdmin && !isDemoAdmin) ? (
            <Link
              to="/workspace/projects/new"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors"
            >
              <span>{tx('Register Project', 'परियोजना जोड़ें')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/workspace/projects"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors"
            >
              <span>{tx('GIS & Projects', 'GIS व परियोजनाएं')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            to="/workspace/drones"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#DCE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#ECFDF5] transition-colors"
          >
            <Radar className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <span>{tx('Drone Connect', 'ड्रोन कनेक्ट')}</span>
          </Link>
          {isAdmin ? (
            <Link
              to="/admin/demo-users"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#047857] bg-[#ECFDF5] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Author &amp; Judge IDs</span>
            </Link>
          ) : null}
          {isAdmin && !isDemoAdmin ? (
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#DCE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#F7FAF8] transition-colors"
            >
              <span>Manage Approvals</span>
            </Link>
          ) : null}
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#DCE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#F7FAF8] transition-colors"
          >
            <span>Sessions ({overview?.activeSessionsCount ?? 0})</span>
          </Link>
        </div>
      </div>

      {isAdmin ? (
        <Link
          to="/admin/demo-users"
          className="group grid gap-0 overflow-hidden border border-emerald-950 bg-[#033624] text-white rounded-[4px] transition-colors hover:bg-[#04412B] sm:grid-cols-[1fr_auto]"
        >
          <div className="p-5 sm:p-6">
            <span className="font-mono text-xs text-[#6EE7B7]">Author Showcase Studio</span>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
              Generate fake Citizen, Auditor &amp; Official profiles with shareable Judge IDs
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/80">
              Create demonstration accounts on the spot during your hackathon pitch and copy their
              unique login IDs for judges to inspect any role view.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-emerald-800 bg-[#064E3B] px-5 py-4 text-sm font-semibold text-white sm:border-l sm:border-t-0 sm:px-6">
            <span>Open ID Generator</span>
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
          className="group grid gap-0 overflow-hidden border border-[#A7F3D0] bg-white rounded-[4px] transition-colors hover:border-[#047857] sm:grid-cols-[1fr_auto]"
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
            <div className="lg:col-span-4 border border-emerald-950 bg-[#033624] text-white p-5 rounded-[4px] flex flex-col justify-between">
              <p className="font-mono text-xs text-emerald-200">Tracked Public Works</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {overview.projectSummary.totalProjects}
              </p>
              <p className="mt-1 text-xs text-emerald-100/80">
                {overview.projectSummary.completedProjects} completed ·{' '}
                {overview.projectSummary.ongoingProjects} active
              </p>
            </div>

            <div className="lg:col-span-5 border border-[#DCE7E0] bg-white p-5 rounded-[4px] grid grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-xs text-[#435A4F]">Sanctioned Funds</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#092218]">
                  {formatINR(overview.projectSummary.totalSanctionedBudget)}
                </p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Released: {formatINR(overview.projectSummary.totalFundsReleased)}
                </p>
              </div>
              <div className="border-l border-[#DCE7E0] pl-4">
                <p className="font-mono text-xs text-[#435A4F]">Reported Expenditure</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#047857]">
                  {formatINR(overview.projectSummary.totalReportedExpenditure)}
                </p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Awaiting verify: {overview.projectSummary.pendingVerificationProjects}
                </p>
              </div>
            </div>

            <div className="lg:col-span-3 border border-amber-200 bg-amber-50/70 p-5 rounded-[4px]">
              <p className="font-mono text-xs text-[#92400E]">Audit Attention Queue</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#B45309]">
                {overview.projectSummary.overdueProjects + overview.projectSummary.flaggedProjects}
              </p>
              <p className="mt-1 text-xs text-[#92400E]">
                {overview.projectSummary.overdueProjects} overdue ·{' '}
                {overview.projectSummary.flaggedProjects} flagged
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {user?.role !== 'citizen' && (overview?.highRiskQueue || []).length > 0 ? (
        <section className="border border-amber-300 bg-white rounded-[4px] overflow-hidden">
          <div className="border-b border-amber-200 bg-amber-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#92400E]">
                {tx(
                  'Stage 4 -> Stage 5 · Priority Inspection & Accountability Queue',
                  'चरण 4 -> चरण 5 · प्राथमिकता ऑडिट व कार्रवाई कतार'
                )}
              </span>
              <h2 className="font-display text-base font-bold text-[#092218]">
                {tx(
                  'Flagged & High-Risk Works Ranked by Risk Score',
                  'जोखिम स्कोर के आधार पर चिन्हित व उच्च जोखिम परियोजनाएं'
                )}
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-[#B45309]">
              {overview.highRiskQueue.length} {tx('works flagged', 'कार्य समीक्षा में')}
            </span>
          </div>
          <div className="divide-y divide-[#DCE7E0]">
            {overview.highRiskQueue.slice(0, 5).map((item) => (
              <div
                key={item.projectId}
                className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F7FAF8]"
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
          <section className="lg:col-span-5 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#092218]">
                {isDemoAdmin ? 'Demo Profiles by Role' : 'Accounts by Role'}
              </h2>
              <Link
                to={isDemoAdmin ? '/admin/demo-users' : '/admin/users'}
                className="text-xs font-semibold text-[#047857]"
              >
                {isDemoAdmin ? 'Manage IDs' : 'View Directory'}
              </Link>
            </div>
            <div className="divide-y divide-[#DCE7E0]">
              {Object.entries(adminData.roleBreakdown).map(([roleKey, count]) => (
                <div key={roleKey} className="px-5 py-3.5 flex items-center justify-between">
                  <RoleBadge role={roleKey} />
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#092218]">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-7 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#092218]">
                {isDemoAdmin ? 'Demo Session Telemetry' : 'Pending Approval Queue'}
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
                  You are signed in with a demonstration administrator access ID (
                  <code className="font-mono text-xs text-[#064E3B]">{user?.demoAccessId}</code>).
                  Live user approval tables are isolated to provisioned administrators; use{' '}
                  <Link to="/admin/demo-users" className="font-semibold text-[#047857] underline">
                    Author &amp; Judge IDs
                  </Link>{' '}
                  to create and share fake reviewer accounts.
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
          <section className="lg:col-span-5 border border-[#DCE7E0] bg-white p-5 rounded-[4px] space-y-4">
            <h2 className="font-display text-base font-bold text-[#092218]">
              Jurisdiction &amp; Identity Record
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#DCE7E0] pb-2">
                <dt className="text-[#435A4F]">Email</dt>
                <dd className="font-mono text-xs text-[#092218]">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#DCE7E0] pb-2">
                <dt className="text-[#435A4F]">Email Verification</dt>
                <dd className="font-mono text-xs text-[#047857]">
                  {user?.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#DCE7E0] pb-2">
                <dt className="text-[#435A4F]">Assigned Districts</dt>
                <dd className="text-right text-[#092218]">
                  {user?.assignedDistricts?.length ? user.assignedDistricts.join(', ') : 'All public'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#DCE7E0] pb-2">
                <dt className="text-[#435A4F]">Assigned Panchayats</dt>
                <dd className="text-right text-[#092218]">
                  {user?.assignedPanchayats?.length ? user.assignedPanchayats.join(', ') : 'All public'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#435A4F]">Last Sign In</dt>
                <dd className="font-mono text-xs text-[#092218]">
                  {formatTimestamp(user?.lastLoginAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="lg:col-span-7 border border-[#DCE7E0] bg-white p-5 rounded-[4px] space-y-4">
            <h2 className="font-display text-base font-bold text-[#092218]">
              Active Workspace Capabilities
            </h2>
            <div className="divide-y divide-[#DCE7E0] border border-[#DCE7E0] rounded-[4px]">
              {(overview?.phase?.activeCapabilities || []).map((cap) => (
                <div key={cap} className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#092218]">{cap}</span>
                  <span className="rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-xs text-[#047857]">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <section className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#092218]">
            Recent Infrastructure Projects
          </h2>
          <Link to="/workspace/projects" className="text-xs font-semibold text-[#047857]">
            Open Project Registry
          </Link>
        </div>
        {(overview?.recentProjects || []).length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No projects registered yet"
              description="Registered public infrastructure projects and demonstration records will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DCE7E0] bg-[#F7FAF8] text-xs text-[#435A4F]">
                <tr>
                  <th className="px-5 py-3 font-mono">Project ID</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">District / Panchayat</th>
                  <th className="px-5 py-3 font-mono">Sanctioned</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E0]">
                {overview.recentProjects.map((proj) => (
                  <tr key={proj._id} className="hover:bg-[#F7FAF8]">
                    <td className="px-5 py-3 font-mono text-xs text-[#047857] whitespace-nowrap">
                      <Link to={`/workspace/projects/${proj.projectId}`} className="hover:underline">
                        {proj.projectId}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/workspace/projects/${proj.projectId}`}
                          className="font-medium text-[#092218] hover:text-[#047857]"
                        >
                          {proj.name}
                        </Link>
                        {proj.isDemoData ? <DemoBadge /> : null}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#435A4F] whitespace-nowrap">
                      {proj.district} · {proj.gramPanchayat}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#092218] whitespace-nowrap">
                      {formatINR(proj.sanctionedBudget)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <StatusBadge status={proj.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#092218]">
            {isAdmin ? 'Recent Platform Activity' : 'Your Recent Account Activity'}
          </h2>
          {isAdmin && !isDemoAdmin ? (
            <Link to="/admin/activity-logs" className="text-xs font-semibold text-[#047857]">
              Full Audit Log
            </Link>
          ) : (
            <Link to="/profile" className="text-xs font-semibold text-[#047857]">
              View All Activity
            </Link>
          )}
        </div>

        {(() => {
          const logs = isAdmin ? adminData?.recentLogs || [] : overview?.recentActivities || [];
          if (logs.length === 0) {
            return (
              <div className="p-5">
                <EmptyState title="No recorded events yet" />
              </div>
            );
          }
          return (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DCE7E0] bg-[#F7FAF8] text-xs text-[#435A4F]">
                  <tr>
                    <th className="px-5 py-3 font-mono">Timestamp</th>
                    <th className="px-5 py-3 font-mono">Action</th>
                    {isAdmin ? <th className="px-5 py-3">Actor</th> : null}
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7E0]">
                  {logs.map((entry) => (
                    <tr key={entry._id}>
                      <td className="px-5 py-3 font-mono text-xs text-[#435A4F] whitespace-nowrap">
                        {formatTimestamp(entry.createdAt)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-medium text-[#092218] whitespace-nowrap">
                        {entry.action}
                      </td>
                      {isAdmin ? (
                        <td className="px-5 py-3 text-xs text-[#435A4F] whitespace-nowrap">
                          {entry.userId?.email || entry.actorRole}
                        </td>
                      ) : null}
                      <td className="px-5 py-3 text-[#092218]">{entry.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
