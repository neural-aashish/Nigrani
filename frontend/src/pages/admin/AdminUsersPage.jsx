import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

export function AdminUsersPage() {
  const { user } = useAuth();
  const isDemoAdmin = Boolean(user?.isDemoAccount);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    search: '',
    role: '',
    accountStatus: searchParams.get('status') || '',
    page: 1,
  });
  const [selectedUser, setSelectedUser] = useState(null);
  const [editForm, setEditForm] = useState({
    accountStatus: 'active',
    role: 'citizen',
    department: '',
    designation: '',
    districtsText: '',
    panchayatsText: '',
    approvalNote: '',
  });
  const [actionFeedback, setActionFeedback] = useState(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users', filters],
    queryFn: async () => {
      const params = {
        page: filters.page,
        limit: 15,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.role) params.role = filters.role;
      if (filters.accountStatus) params.accountStatus = filters.accountStatus;

      const res = await api.get('/admin/users', { params });
      return res.data;
    },
    enabled: !isDemoAdmin,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ userId, payload }) => {
      const res = await api.patch(`/admin/users/${userId}`, payload);
      return res.data;
    },
    onSuccess: (res) => {
      setActionFeedback({ type: 'success', message: res.message || 'User record updated.' });
      setSelectedUser(null);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-activity-logs'] });
    },
    onError: (err) => {
      setActionFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  if (isDemoAdmin) {
    return (
      <div className="border border-[#DCE7E0] bg-white p-8 rounded-[4px] space-y-4 max-w-2xl">
        <p className="font-mono text-xs uppercase text-[#047857]">Demo Administrator Scope</p>
        <h1 className="font-display text-2xl font-bold text-[#092218]">
          Use Author Studio for Showcase Accounts
        </h1>
        <p className="text-sm leading-relaxed text-[#435A4F]">
          Production account approval tables are restricted to full administrators. Use Author Studio
          to create and manage temporary Citizen, Auditor, and Official showcase accounts and Judge IDs.
        </p>
        <Link
          to="/admin/demo-users"
          className="inline-flex items-center rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
        >
          Open Author &amp; Judge IDs
        </Link>
      </div>
    );
  }

  function openEditor(target) {
    setActionFeedback(null);
    setSelectedUser(target);
    setEditForm({
      accountStatus: target.accountStatus,
      role: target.role,
      department: target.department || '',
      designation: target.designation || '',
      districtsText: (target.assignedDistricts || []).join(', '),
      panchayatsText: (target.assignedPanchayats || []).join(', '),
      approvalNote: target.approvalNote || '',
    });
  }

  function handleSaveUser(e) {
    e.preventDefault();
    if (!selectedUser) return;

    const payload = {
      accountStatus: editForm.accountStatus,
      role: editForm.role,
      department: editForm.department.trim(),
      designation: editForm.designation.trim(),
      approvalNote: editForm.approvalNote.trim(),
      assignedDistricts: editForm.districtsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      assignedPanchayats: editForm.panchayatsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    updateMutation.mutate({ userId: selectedUser._id, payload });
  }

  const users = usersQuery.data?.data?.users || [];
  const meta = usersQuery.data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#044E31]">
            Users &amp; Official Account Approvals
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review pending government official and auditor registrations, assign jurisdictions, and
            manage account status.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-600">Total records: {meta.total}</span>
      </div>

      {actionFeedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            actionFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {actionFeedback.message}
        </div>
      ) : null}

      <div className="border border-slate-200 bg-white p-4 rounded-[4px] grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="user-search" className="block text-xs font-medium text-slate-600">
            Search Name, Email, or Department
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="user-search"
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              placeholder="Search accounts..."
              className="block w-full rounded-[4px] border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#059669] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-role" className="block text-xs font-medium text-slate-600">
            Role
          </label>
          <select
            id="filter-role"
            value={filters.role}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value, page: 1 }))}
            className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#059669] focus:outline-none"
          >
            <option value="">All Roles</option>
            <option value="official">Government Official</option>
            <option value="auditor">Auditor</option>
            <option value="citizen">Citizen</option>
            <option value="admin">Administrator</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-status" className="block text-xs font-medium text-slate-600">
            Account Status
          </label>
          <select
            id="filter-status"
            value={filters.accountStatus}
            onChange={(e) =>
              setFilters((f) => ({ ...f, accountStatus: e.target.value, page: 1 }))
            }
            className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#059669] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending Approval</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {usersQuery.isLoading ? (
        <LoadingState label="Loading user directory..." />
      ) : usersQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(usersQuery.error)}
          onRetry={() => usersQuery.refetch()}
        />
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching accounts"
          description="Adjust your search term or role/status filters."
        />
      ) : (
        <div className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Department &amp; Jurisdiction</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#044E31]">{item.name}</p>
                      <p className="font-mono text-xs text-slate-500">{item.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <RoleBadge role={item.role} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <p className="text-slate-800 font-medium">{item.department || '—'}</p>
                      <p>
                        {item.assignedDistricts?.length
                          ? `Districts: ${item.assignedDistricts.join(', ')}`
                          : 'No assigned districts'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={item.accountStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="rounded-[4px] border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#044E31] hover:bg-slate-100 cursor-pointer"
                      >
                        Manage
                      </button>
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

      {selectedUser ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-user-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-lg border border-slate-200 bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h2 id="manage-user-heading" className="font-display text-lg font-bold text-[#044E31]">
                  Review &amp; Configure Account
                </h2>
                <p className="font-mono text-xs text-slate-500">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close modal"
                className="rounded-[4px] p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-status" className="block text-xs font-semibold text-[#044E31]">
                    Account Status
                  </label>
                  <select
                    id="edit-status"
                    value={editForm.accountStatus}
                    onChange={(e) => setEditForm((f) => ({ ...f, accountStatus: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="pending">Pending Approval</option>
                    <option value="active">Active (Approved)</option>
                    <option value="suspended">Suspended</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-role" className="block text-xs font-semibold text-[#044E31]">
                    Assigned Role
                  </label>
                  <select
                    id="edit-role"
                    value={editForm.role}
                    onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="citizen">Citizen</option>
                    <option value="official">Government Official</option>
                    <option value="auditor">Auditor</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-dept" className="block text-xs font-semibold text-[#044E31]">
                    Department
                  </label>
                  <input
                    id="edit-dept"
                    type="text"
                    value={editForm.department}
                    onChange={(e) => setEditForm((f) => ({ ...f, department: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-desig" className="block text-xs font-semibold text-[#044E31]">
                    Designation
                  </label>
                  <input
                    id="edit-desig"
                    type="text"
                    value={editForm.designation}
                    onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-districts" className="block text-xs font-semibold text-[#044E31]">
                  Assigned Districts (comma-separated)
                </label>
                <input
                  id="edit-districts"
                  type="text"
                  value={editForm.districtsText}
                  onChange={(e) => setEditForm((f) => ({ ...f, districtsText: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="edit-panchayats" className="block text-xs font-semibold text-[#044E31]">
                  Assigned Gram Panchayats (comma-separated)
                </label>
                <input
                  id="edit-panchayats"
                  type="text"
                  value={editForm.panchayatsText}
                  onChange={(e) => setEditForm((f) => ({ ...f, panchayatsText: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="edit-note" className="block text-xs font-semibold text-[#044E31]">
                  Decision / Audit Note
                </label>
                <textarea
                  id="edit-note"
                  rows={2}
                  value={editForm.approvalNote}
                  onChange={(e) => setEditForm((f) => ({ ...f, approvalNote: e.target.value }))}
                  placeholder="Verification note recorded in audit log..."
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="rounded-[4px] border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
