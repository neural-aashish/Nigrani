import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge, RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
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
  const isAdmin = user?.role === 'admin';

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
      <div className="border border-slate-200 bg-white p-6 rounded-[4px] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#044E31]">
              Welcome, {user?.name}
            </h1>
            <RoleBadge role={user?.role} />
            <StatusBadge status={user?.accountStatus} />
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            {user?.department
              ? `${user.department}${user.designation ? ` — ${user.designation}` : ''}`
              : overview?.phase?.current || 'Nigrani AI Workspace'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {user?.role === 'official' || (isAdmin && !user?.isDemoAccount) ? (
            <Link
              to="/workspace/projects/new"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] transition-colors"
            >
              <span>Register Project</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/workspace/projects"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] transition-colors"
            >
              <span>Browse Projects</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          {isAdmin && !user?.isDemoAccount ? (
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#044E31] hover:bg-slate-50 transition-colors"
            >
              <span>Manage Approvals</span>
            </Link>
          ) : null}
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#044E31] hover:bg-slate-50 transition-colors"
          >
            <span>Profile &amp; Sessions ({overview?.activeSessionsCount ?? 0})</span>
          </Link>
        </div>
      </div>

      {user?.role === 'citizen' || user?.role === 'auditor' ? (
        <Link
          to="/workspace/evidence"
          className="group grid gap-0 overflow-hidden border border-emerald-950/15 bg-white transition-colors hover:border-emerald-800/40 sm:grid-cols-[1fr_auto]"
        >
          <div className="p-5 sm:p-6">
            <p className="font-mono text-[11px] text-emerald-800">SATELLITE &amp; GEO-TAGGED EVIDENCE</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-[#123B2B]">Review site images against capture coordinates</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Open sample project footprints, GPS metadata, timestamps, and image checksums. All map imagery is marked as illustrative demo data.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-emerald-950/10 bg-[#F4F8F4] px-5 py-4 text-sm font-semibold text-emerald-900 sm:border-l sm:border-t-0 sm:px-6">
            <span>Open evidence review</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </div>
        </Link>
      ) : null}

      {overview?.projectSummary ? (
        <section aria-label="Live infrastructure project and budget summary">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs uppercase text-slate-500">Tracked Projects</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#044E31]">
                {overview.projectSummary.totalProjects}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {overview.projectSummary.completedProjects} completed •{' '}
                {overview.projectSummary.ongoingProjects} active
              </p>
            </div>

            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs uppercase text-slate-500">Sanctioned Funds</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#044E31]">
                {formatINR(overview.projectSummary.totalSanctionedBudget)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Released: {formatINR(overview.projectSummary.totalFundsReleased)}
              </p>
            </div>

            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs uppercase text-slate-500">Reported Expenditure</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#059669]">
                {formatINR(overview.projectSummary.totalReportedExpenditure)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Pending verification: {overview.projectSummary.pendingVerificationProjects}
              </p>
            </div>

            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs uppercase text-slate-500">Attention Queue</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#B45309]">
                {overview.projectSummary.overdueProjects + overview.projectSummary.flaggedProjects}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {overview.projectSummary.overdueProjects} overdue •{' '}
                {overview.projectSummary.flaggedProjects} flagged
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {isAdmin && adminData ? (
        <>
          <section aria-label="Live MongoDB account statistics">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
                <p className="font-mono text-xs uppercase text-slate-500">Registered Accounts</p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#044E31]">
                  {adminData.counts.totalUsers}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {adminData.counts.activeUsers} active across all roles
                </p>
              </div>

              <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
                <p className="font-mono text-xs uppercase text-slate-500">Pending Approvals</p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#B45309]">
                  {adminData.counts.pendingApprovals}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Official and auditor accounts awaiting review
                </p>
              </div>

              <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
                <p className="font-mono text-xs uppercase text-slate-500">Active Sessions</p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#059669]">
                  {adminData.counts.activeSessions}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {adminData.counts.loginsLast24h} logins recorded in last 24h
                </p>
              </div>

              <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
                <p className="font-mono text-xs uppercase text-slate-500">Suspended Accounts</p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#DC2626]">
                  {adminData.counts.suspendedUsers}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {adminData.counts.rejectedUsers} rejected registration(s)
                </p>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="lg:col-span-5 border border-slate-200 bg-white rounded-[4px] overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#044E31]">
                  Accounts by Role
                </h2>
                <Link to="/admin/users" className="text-xs font-semibold text-[#059669]">
                  View Directory
                </Link>
              </div>
              <div className="divide-y divide-slate-200">
                {Object.entries(adminData.roleBreakdown).map(([roleKey, count]) => (
                  <div key={roleKey} className="px-5 py-3.5 flex items-center justify-between">
                    <RoleBadge role={roleKey} />
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#044E31]">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 border border-slate-200 bg-white rounded-[4px] overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#044E31]">
                  Pending Approval Queue
                </h2>
                <Link to="/admin/users?status=pending" className="text-xs font-semibold text-[#059669]">
                  Review All
                </Link>
              </div>
              {adminData.pendingAccounts.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No pending registrations"
                    description="All official and auditor accounts have been reviewed."
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {adminData.pendingAccounts.map((pendingUser) => (
                    <div
                      key={pendingUser._id}
                      className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#044E31] truncate">
                          {pendingUser.name}
                        </p>
                        <p className="font-mono text-xs text-slate-500 truncate">
                          {pendingUser.email} • {pendingUser.department || 'No department'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <RoleBadge role={pendingUser.role} />
                        <Link
                          to="/admin/users"
                          className="rounded-[4px] border border-slate-300 px-2.5 py-1 text-xs font-medium text-[#044E31] hover:bg-slate-50"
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
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5 border border-slate-200 bg-white p-5 rounded-[4px] space-y-4">
            <h2 className="font-display text-base font-bold text-[#044E31]">
              Jurisdiction &amp; Identity Record
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-mono text-xs text-[#044E31]">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Email Verification</dt>
                <dd className="font-mono text-xs text-[#044E31]">
                  {user?.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Assigned Districts</dt>
                <dd className="text-right text-[#044E31]">
                  {user?.assignedDistricts?.length ? user.assignedDistricts.join(', ') : 'Not assigned'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Assigned Panchayats</dt>
                <dd className="text-right text-[#044E31]">
                  {user?.assignedPanchayats?.length ? user.assignedPanchayats.join(', ') : 'Not assigned'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Last Sign In</dt>
                <dd className="font-mono text-xs text-[#044E31]">
                  {formatTimestamp(user?.lastLoginAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="lg:col-span-7 border border-slate-200 bg-white p-5 rounded-[4px] space-y-4">
            <h2 className="font-display text-base font-bold text-[#044E31]">
              Incremental Module Schedule
            </h2>
            <p className="text-sm text-slate-600">
              Phase 1 authentication, authorization, and activity logging are active. Subsequent
              infrastructure, GIS, AI verification, and reporting workflows unlock incrementally:
            </p>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-[4px]">
              {overview?.phase?.upcomingModules?.map((mod) => (
                <div key={mod.phase} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs font-medium text-[#059669]">{mod.phase}</span>
                    <p className="text-sm font-medium text-[#044E31]">{mod.title}</p>
                  </div>
                  <span className="rounded-[3px] border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600">
                    Scheduled
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <section className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#044E31]">
            Recent Infrastructure Projects
          </h2>
          <Link to="/workspace/projects" className="text-xs font-semibold text-[#059669]">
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
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-mono">Project ID</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">District / Panchayat</th>
                  <th className="px-5 py-3 font-mono">Sanctioned</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.recentProjects.map((proj) => (
                  <tr key={proj._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-[#059669] whitespace-nowrap">
                      <Link to={`/workspace/projects/${proj.projectId}`} className="hover:underline">
                        {proj.projectId}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/workspace/projects/${proj.projectId}`}
                          className="font-medium text-[#044E31] hover:text-[#059669]"
                        >
                          {proj.name}
                        </Link>
                        {proj.isDemoData ? <DemoBadge /> : null}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {proj.district} • {proj.gramPanchayat}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#044E31] whitespace-nowrap">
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

      <section className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#044E31]">
            {isAdmin ? 'Recent Platform Activity' : 'Your Recent Account Activity'}
          </h2>
          {isAdmin ? (
            <Link to="/admin/activity-logs" className="text-xs font-semibold text-[#059669]">
              Full Audit Log
            </Link>
          ) : (
            <Link to="/profile" className="text-xs font-semibold text-[#059669]">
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
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-mono">Timestamp</th>
                    <th className="px-5 py-3 font-mono">Action</th>
                    {isAdmin ? <th className="px-5 py-3">Actor</th> : null}
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((entry) => (
                    <tr key={entry._id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTimestamp(entry.createdAt)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-medium text-[#044E31] whitespace-nowrap">
                        {entry.action}
                      </td>
                      {isAdmin ? (
                        <td className="px-5 py-3 text-xs text-slate-700 whitespace-nowrap">
                          {entry.userId?.email || entry.actorRole}
                        </td>
                      ) : null}
                      <td className="px-5 py-3 text-slate-700">{entry.description}</td>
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
