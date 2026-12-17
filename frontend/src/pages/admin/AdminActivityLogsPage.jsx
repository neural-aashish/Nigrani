import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

export function AdminActivityLogsPage() {
  const { user } = useAuth();
  const isDemoAdmin = Boolean(user?.isDemoAccount);
  const [filters, setFilters] = useState({
    search: '',
    actorRole: '',
    page: 1,
  });

  const logsQuery = useQuery({
    queryKey: ['admin-activity-logs', filters],
    queryFn: async () => {
      const params = {
        page: filters.page,
        limit: 25,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.actorRole) params.actorRole = filters.actorRole;
      const res = await api.get('/admin/activity-logs', { params });
      return res.data;
    },
    enabled: !isDemoAdmin,
  });

  if (isDemoAdmin) {
    return (
      <div className="border border-[#DCE7E0] bg-white p-8 rounded-[4px] space-y-4 max-w-2xl">
        <p className="font-mono text-xs uppercase text-[#047857]">Demo Administrator Scope</p>
        <h1 className="font-display text-2xl font-bold text-[#092218]">
          System Activity Logs Restricted
        </h1>
        <p className="text-sm leading-relaxed text-[#435A4F]">
          Organization-wide security logs are reserved for provisioned administrators. Your demo
          session activity remains visible in Profile &amp; Sessions.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/demo-users"
            className="inline-flex items-center rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
          >
            Open Author &amp; Judge IDs
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center rounded-[4px] border border-[#DCE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#092218] hover:bg-[#F7FAF8]"
          >
            My Profile &amp; Sessions
          </Link>
        </div>
      </div>
    );
  }

  const logs = logsQuery.data?.data?.logs || [];
  const meta = logsQuery.data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#044E31]">
            Immutable System Activity Logs
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Chronological authentication, approval, session, and RBAC events persisted in MongoDB.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-600">Events logged: {meta.total}</span>
      </div>

      <div className="border border-slate-200 bg-white p-4 rounded-[4px] grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="log-search" className="block text-xs font-medium text-slate-600">
            Search Action or Description
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="log-search"
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              placeholder="e.g. AUTH_LOGIN, ADMIN_USER_UPDATED"
              className="block w-full rounded-[4px] border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#059669] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="log-role" className="block text-xs font-medium text-slate-600">
            Actor Role
          </label>
          <select
            id="log-role"
            value={filters.actorRole}
            onChange={(e) => setFilters((f) => ({ ...f, actorRole: e.target.value, page: 1 }))}
            className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#059669] focus:outline-none"
          >
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="official">Official</option>
            <option value="auditor">Auditor</option>
            <option value="citizen">Citizen</option>
            <option value="system">System</option>
            <option value="anonymous">Anonymous</option>
          </select>
        </div>
      </div>

      {logsQuery.isLoading ? (
        <LoadingState label="Loading activity audit trail..." />
      ) : logsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(logsQuery.error)}
          onRetry={() => logsQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit logs matched" description="Try clearing the filter terms." />
      ) : (
        <div className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-mono">Timestamp</th>
                  <th className="px-5 py-3 font-mono">Action</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 font-mono">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs font-medium text-[#044E31] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {log.userId?.email || log.actorRole}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{log.description}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {log.ipAddress || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 px-5 py-3 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                className="rounded-[4px] border border-slate-300 px-3 py-1 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="rounded-[4px] border border-slate-300 px-3 py-1 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
