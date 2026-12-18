import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clipboard, ExternalLink, KeyRound, Power, Sparkles, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

const INITIAL_FORM = {
  name: '',
  role: 'citizen',
  department: '',
  designation: '',
  district: 'Jaipur',
  gramPanchayat: 'Bassi',
};

const QUICK_PRESETS = {
  citizen: [
    { name: 'Priya Deshmukh', district: 'Jaipur', gramPanchayat: 'Bassi', designation: 'Gram Sabha Observer' },
    { name: 'Mahesh Choudhary', district: 'Sikar', gramPanchayat: 'Danta Ramgarh', designation: 'Ward Citizen Reviewer' },
    { name: 'Anita Rathore', district: 'Jodhpur', gramPanchayat: 'Mandore', designation: 'School Parent Committee' },
  ],
  auditor: [
    { name: 'Vikram Singhania', department: 'Directorate of Local Fund Audit', district: 'Jaipur', gramPanchayat: 'Chaksu', designation: 'Lead Field Auditor' },
    { name: 'Dr. Kavita Joshi', department: 'State Vigilance & Audit Wing', district: 'Udaipur', gramPanchayat: 'Gogunda', designation: 'Technical Quality Auditor' },
  ],
  official: [
    { name: 'Suresh Meena', department: 'Public Works Department (PWD)', district: 'Jaipur', gramPanchayat: 'Bassi', designation: 'Assistant Engineer' },
    { name: 'Rajeshwari Verma', department: 'Public Health Engineering Dept (PHED)', district: 'Sikar', gramPanchayat: 'Danta Ramgarh', designation: 'Junior Civil Engineer' },
  ],
};

export function AdminDemoUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(INITIAL_FORM);
  const [feedback, setFeedback] = useState(null);
  const [createdId, setCreatedId] = useState('');

  const demoUsersQuery = useQuery({
    queryKey: ['admin-demo-users'],
    queryFn: async () => {
      const response = await api.get('/admin/demo-users');
      return response.data?.data?.users || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post('/admin/demo-users', payload);
      return response.data?.data;
    },
    onSuccess: async (data) => {
      setCreatedId(data.demoAccessId);
      setFeedback({
        type: 'success',
        message: `Created ${data.user?.role} profile with Access ID ${data.demoAccessId}.`,
      });
      setForm(INITIAL_FORM);
      await queryClient.invalidateQueries({ queryKey: ['admin-demo-users'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (error) =>
      setFeedback({ type: 'error', message: getApiErrorMessage(error, 'Could not create the access account.') }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, accountStatus }) => {
      const res = await api.patch(`/admin/demo-users/${id}`, { accountStatus });
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin-demo-users'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.delete(`/admin/demo-users/${id}`);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin-demo-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);
    setCreatedId('');
    createMutation.mutate({
      name: form.name.trim(),
      role: form.role,
      department: form.department.trim(),
      designation: form.designation.trim(),
      district: form.district.trim(),
      gramPanchayat: form.gramPanchayat.trim(),
    });
  }

  function handleQuickCreate(role) {
    const pool = QUICK_PRESETS[role];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setFeedback(null);
    setCreatedId('');
    createMutation.mutate({
      name: picked.name,
      role,
      department: picked.department || '',
      designation: picked.designation || '',
      district: picked.district,
      gramPanchayat: picked.gramPanchayat,
    });
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ type: 'success', message: `${label} copied to clipboard.` });
    } catch {
      setFeedback({ type: 'error', message: 'Clipboard unavailable. Select and copy manually.' });
    }
  }

  const needsDepartment = form.role === 'official' || form.role === 'auditor';
  const users = demoUsersQuery.data || [];

  return (
    <div className="space-y-6 animate-settle">
      <header className="border border-emerald-950 surface-sidebar-emerald text-white p-6 rounded-2xl flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="font-mono text-xs text-[#6EE7B7]">
            Access Studio · {currentUser?.demoAccessId || 'Administrator'}
          </span>
          <h1 className="mt-1.5 font-editorial text-2xl font-semibold sm:text-3xl">
            Scoped Role Profile &amp; Access ID Generator
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/80">
            Provision temporary Citizen, Auditor, or Official profiles for authorized field reviewers.
            Share any generated ID or direct sign-in link cleanly without password setup.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={() => handleQuickCreate('citizen')}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-3.5 py-2 text-xs font-semibold text-[#033624] hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
            <span>+ Random Citizen</span>
          </button>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={() => handleQuickCreate('auditor')}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-400/60 bg-[#064E3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
            <span>+ Random Auditor</span>
          </button>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={() => handleQuickCreate('official')}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-400/60 bg-[#064E3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
            <span>+ Random Official</span>
          </button>
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {createdId ? (
        <section className="flex flex-col gap-3 rounded-[4px] border border-[#047857] bg-[#ECFDF5] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs text-[#047857]">Newly Minted Judge Access ID</p>
            <p className="mt-1 break-all font-mono text-xl font-bold text-[#033624]">{createdId}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyText(createdId, createdId)}
              className="inline-flex items-center justify-center gap-2 rounded-[4px] border border-[#047857] bg-white px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#F7FAF8] cursor-pointer"
            >
              <Clipboard className="h-3.5 w-3.5" aria-hidden="true" /> Copy ID
            </button>
            <button
              type="button"
              onClick={() =>
                copyText(`${window.location.origin}/login?accessId=${encodeURIComponent(createdId)}`, 'Judge login link')
              }
              className="inline-flex items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Copy Login Link
            </button>
          </div>
        </section>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.25fr)]">
        <form
          onSubmit={handleSubmit}
          className="border border-[#DCE7E0] bg-white p-5 sm:p-6 rounded-[4px] self-start"
        >
          <div className="flex items-center gap-2 text-[#064E3B]">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#092218]">Custom Role Profile</h2>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="demo-name" className="block text-sm font-medium text-[#092218]">
                Display Name
              </label>
              <input
                id="demo-name"
                required
                minLength={2}
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
                placeholder="Ananya Sharma"
                className="mt-1.5 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2.5 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="demo-role" className="block text-sm font-medium text-[#092218]">
                Workspace Role
              </label>
              <select
                id="demo-role"
                value={form.role}
                onChange={(e) => setForm((current) => ({ ...current, role: e.target.value }))}
                className="mt-1.5 w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2.5 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
              >
                <option value="citizen">Citizen (Satellite &amp; Public Explorer)</option>
                <option value="auditor">Auditor (Verify Satellite &amp; Flags)</option>
                <option value="official">Government Official (Projects &amp; Tranches)</option>
              </select>
            </div>

            {needsDepartment ? (
              <div>
                <label htmlFor="demo-department" className="block text-sm font-medium text-[#092218]">
                  Department
                </label>
                <input
                  id="demo-department"
                  required
                  value={form.department}
                  onChange={(e) => setForm((current) => ({ ...current, department: e.target.value }))}
                  placeholder="Directorate of Local Fund Audit"
                  className="mt-1.5 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2.5 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                />
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="demo-district" className="block text-sm font-medium text-[#092218]">
                  District
                </label>
                <input
                  id="demo-district"
                  value={form.district}
                  onChange={(e) => setForm((current) => ({ ...current, district: e.target.value }))}
                  placeholder="Jaipur"
                  className="mt-1.5 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2.5 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="demo-panchayat" className="block text-sm font-medium text-[#092218]">
                  Gram Panchayat
                </label>
                <input
                  id="demo-panchayat"
                  value={form.gramPanchayat}
                  onChange={(e) =>
                    setForm((current) => ({ ...current, gramPanchayat: e.target.value }))
                  }
                  placeholder="Bassi"
                  className="mt-1.5 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2.5 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#065F46] disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{createMutation.isPending ? 'Generating ID…' : 'Create Profile & Access ID'}</span>
            </button>
          </div>
        </form>

        <section className="min-w-0 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#092218]">
                Active Showcase &amp; Judge IDs
              </h2>
              <p className="mt-0.5 text-xs text-[#435A4F]">
                Share any ID or copy its direct login URL for instant reviewer sign-in.
              </p>
            </div>
            <span className="font-mono text-xs text-[#047857]">{users.length} profiles</span>
          </div>

          {demoUsersQuery.isLoading ? <LoadingState label="Loading access profiles…" /> : null}
          {demoUsersQuery.isError ? (
            <ErrorState
              title="Could not load access profiles"
              message={getApiErrorMessage(demoUsersQuery.error)}
              onRetry={() => demoUsersQuery.refetch()}
            />
          ) : null}
          {!demoUsersQuery.isLoading && !demoUsersQuery.isError && users.length === 0 ? (
            <EmptyState
              title="No access profiles yet"
              description="Use the quick generator buttons or custom form to provision role profiles."
            />
          ) : null}
          {!demoUsersQuery.isLoading && !demoUsersQuery.isError && users.length > 0 ? (
            <div className="divide-y divide-[#DCE7E0]">
              {users.map((profile) => {
                const isProtectedCore = ['AUTHOR-NIGRANI-01', 'JUDGE-ADMIN-01'].includes(
                  profile.demoAccessId
                );
                const isActive = profile.accountStatus === 'active';
                return (
                  <div
                    key={profile._id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#092218]">
                          {profile.name}
                        </p>
                        <RoleBadge role={profile.role} />
                        <StatusBadge status={profile.accountStatus} />
                        {profile.demoAccessId?.startsWith('AUTHOR-') ? (
                          <span className="inline-flex items-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#064E3B]">
                            Master Author
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-[#435A4F]">
                        {profile.department || profile.designation || 'Public transparency profile'}
                        {profile.assignedDistricts?.length
                          ? ` · ${profile.assignedDistricts.join(', ')}`
                          : ''}
                      </p>
                      <p className="mt-1.5 break-all font-mono text-xs font-semibold text-[#047857]">
                        {profile.demoAccessId || 'No access ID'}
                      </p>
                    </div>

                    {profile.demoAccessId ? (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(profile.demoAccessId, profile.demoAccessId)}
                          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#DCE7E0] px-2.5 py-1.5 text-xs font-semibold text-[#092218] hover:bg-[#F2F8F5] cursor-pointer"
                        >
                          <Clipboard className="h-3.5 w-3.5" aria-hidden="true" /> Copy ID
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `${window.location.origin}/login?accessId=${encodeURIComponent(profile.demoAccessId)}`,
                              'Direct judge link'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Link
                        </button>
                        {!isProtectedCore ? (
                          <>
                            <button
                              type="button"
                              disabled={toggleMutation.isPending}
                              onClick={() =>
                                toggleMutation.mutate({
                                  id: profile._id,
                                  accountStatus: isActive ? 'suspended' : 'active',
                                })
                              }
                              title={isActive ? 'Suspend ID' : 'Activate ID'}
                              className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE7E0] px-2 py-1.5 text-xs text-[#435A4F] hover:bg-[#F7FAF8] cursor-pointer"
                            >
                              <Power className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteMutation.mutate(profile._id)}
                              title="Remove access profile"
                              aria-label={`Remove ${profile.name}`}
                              className="inline-flex items-center gap-1 rounded-[4px] border border-red-200 px-2 py-1.5 text-xs text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      </section>
    </div>
  );
}
