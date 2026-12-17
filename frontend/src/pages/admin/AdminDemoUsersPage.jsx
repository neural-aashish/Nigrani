import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clipboard, KeyRound, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { RoleBadge } from '../../components/common/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

const INITIAL_FORM = { name: '', role: 'citizen', department: '', district: '', gramPanchayat: '' };

export function AdminDemoUsersPage() {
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
      setFeedback({ type: 'success', message: 'Demo account created. Share the access ID with a reviewer.' });
      setForm(INITIAL_FORM);
      await queryClient.invalidateQueries({ queryKey: ['admin-demo-users'] });
    },
    onError: (error) => setFeedback({ type: 'error', message: getApiErrorMessage(error, 'Could not create the demo account.') }),
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);
    setCreatedId('');
    createMutation.mutate({
      name: form.name.trim(),
      role: form.role,
      department: form.department.trim(),
      district: form.district.trim(),
      gramPanchayat: form.gramPanchayat.trim(),
    });
  }

  async function copyId(id) {
    try {
      await navigator.clipboard.writeText(id);
      setFeedback({ type: 'success', message: `${id} copied to clipboard.` });
    } catch {
      setFeedback({ type: 'error', message: 'Clipboard access is unavailable. Select and copy the ID.' });
    }
  }

  const needsDepartment = form.role === 'official' || form.role === 'auditor';
  const users = demoUsersQuery.data || [];

  return (
    <div className="space-y-6 animate-settle">
      <header className="border-b border-emerald-950/15 pb-5">
        <p className="font-mono text-xs text-emerald-800">ADMIN / JUDGE SESSION TOOLS</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-[#123B2B] sm:text-3xl">Create judge demo accounts</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Generate fictional citizen, auditor, or official profiles and a unique access ID. These
          accounts are labeled as demonstration data and use no real email or password.
        </p>
      </header>

      {feedback ? (
        <div role="status" className={`border px-4 py-3 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-red-200 bg-red-50 text-red-900'}`}>
          {feedback.message}
        </div>
      ) : null}

      {createdId ? (
        <section className="flex flex-col gap-3 border border-emerald-800/25 bg-[#F0F7F1] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] text-emerald-800">NEW JUDGE ACCESS ID</p>
            <p className="mt-1 break-all font-mono text-lg font-semibold text-[#123B2B]">{createdId}</p>
          </div>
          <button type="button" onClick={() => copyId(createdId)} className="inline-flex items-center justify-center gap-2 border border-emerald-800/25 bg-white px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50">
            <Clipboard className="h-4 w-4" aria-hidden="true" /> Copy ID
          </button>
        </section>
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[minmax(300px,0.72fr)_minmax(0,1.28fr)]">
        <form onSubmit={handleSubmit} className="border border-emerald-950/15 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2 text-emerald-900">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">New demo profile</h2>
          </div>
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="demo-name" className="block text-sm font-medium text-[#123B2B]">Display name</label>
              <input id="demo-name" required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} placeholder="Ananya Sharma" className="mt-1.5 w-full border border-slate-300 px-3 py-2.5 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="demo-role" className="block text-sm font-medium text-[#123B2B]">Workspace role</label>
              <select id="demo-role" value={form.role} onChange={(e) => setForm((current) => ({ ...current, role: e.target.value }))} className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none">
                <option value="citizen">Citizen</option>
                <option value="auditor">Auditor</option>
                <option value="official">Government official</option>
              </select>
            </div>
            {needsDepartment ? (
              <div>
                <label htmlFor="demo-department" className="block text-sm font-medium text-[#123B2B]">Department</label>
                <input id="demo-department" required value={form.department} onChange={(e) => setForm((current) => ({ ...current, department: e.target.value }))} placeholder="Rural Works Department" className="mt-1.5 w-full border border-slate-300 px-3 py-2.5 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none" />
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <div>
                <label htmlFor="demo-district" className="block text-sm font-medium text-[#123B2B]">District</label>
                <input id="demo-district" value={form.district} onChange={(e) => setForm((current) => ({ ...current, district: e.target.value }))} placeholder="Jaipur" className="mt-1.5 w-full border border-slate-300 px-3 py-2.5 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none" />
              </div>
              <div>
                <label htmlFor="demo-panchayat" className="block text-sm font-medium text-[#123B2B]">Gram Panchayat</label>
                <input id="demo-panchayat" value={form.gramPanchayat} onChange={(e) => setForm((current) => ({ ...current, gramPanchayat: e.target.value }))} placeholder="Bassi" className="mt-1.5 w-full border border-slate-300 px-3 py-2.5 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none" />
              </div>
            </div>
            <button type="submit" disabled={createMutation.isPending} className="flex w-full items-center justify-center gap-2 bg-[#059669] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:opacity-60">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {createMutation.isPending ? 'Creating account…' : 'Create demo account'}
            </button>
          </div>
        </form>

        <section className="min-w-0 border border-emerald-950/15 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-emerald-950/10 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#123B2B]">Available demo accounts</h2>
              <p className="mt-1 text-xs text-slate-500">Share the ID with judges; no password is required.</p>
            </div>
            <span className="font-mono text-xs text-slate-500">{users.length} profiles</span>
          </div>
          {demoUsersQuery.isLoading ? <LoadingState label="Loading demo accounts…" /> : null}
          {demoUsersQuery.isError ? <ErrorState title="Could not load demo accounts" message={getApiErrorMessage(demoUsersQuery.error)} onRetry={() => demoUsersQuery.refetch()} /> : null}
          {!demoUsersQuery.isLoading && !demoUsersQuery.isError && users.length === 0 ? <EmptyState title="No demo users yet" description="Create a fictional profile to generate its judge ID." /> : null}
          {!demoUsersQuery.isLoading && !demoUsersQuery.isError && users.length > 0 ? (
            <div className="divide-y divide-emerald-950/10">
              {users.map((user) => (
                <div key={user._id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#123B2B]">{user.name}</p>
                      <RoleBadge role={user.role} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{user.department || user.designation || 'Public transparency view'}</p>
                    <p className="mt-2 break-all font-mono text-xs text-emerald-900">{user.demoAccessId || 'No judge ID — re-run demo user seed'}</p>
                  </div>
                  {user.demoAccessId ? (
                    <button type="button" onClick={() => copyId(user.demoAccessId)} className="inline-flex items-center justify-center gap-2 border border-emerald-950/15 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50">
                      <Clipboard className="h-3.5 w-3.5" aria-hidden="true" /> Copy ID
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </section>
    </div>
  );
}
