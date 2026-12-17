import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Monitor, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { RoleBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

export function ProfilePage() {
  const { user, setUser, logoutAll } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    department: user?.department || '',
    designation: user?.designation || '',
  });
  const [profileFeedback, setProfileFeedback] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [passwordFeedback, setPasswordFeedback] = useState(null);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        department: user.department || '',
        designation: user.designation || '',
      });
    }
  }, [user]);

  const sessionsQuery = useQuery({
    queryKey: ['my-sessions'],
    queryFn: async () => {
      const res = await api.get('/auth/sessions');
      return res.data?.data?.sessions || [];
    },
  });

  const activityQuery = useQuery({
    queryKey: ['my-activity'],
    queryFn: async () => {
      const res = await api.get('/auth/activity', { params: { page: 1, limit: 12 } });
      return res.data?.data?.logs || [];
    },
  });

  const profileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put('/auth/me', payload);
      return res.data;
    },
    onSuccess: (res) => {
      if (res.data?.user) {
        setUser(res.data.user);
      }
      setProfileFeedback({ type: 'success', message: 'Profile details saved.' });
      queryClient.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: (err) => {
      setProfileFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/auth/change-password', payload);
      return res.data;
    },
    onSuccess: () => {
      setPasswordForm({ currentPassword: '', newPassword: '' });
      setPasswordFeedback({
        type: 'success',
        message: 'Password updated. Other active sessions were signed out.',
      });
      queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: (err) => {
      setPasswordFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (sessionId) => {
      const res = await api.delete(`/auth/sessions/${sessionId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['my-activity'] });
    },
  });

  async function handleLogoutAll() {
    await logoutAll();
    navigate('/login');
  }

  return (
    <div className="space-y-6 animate-settle">
      <div className="border border-slate-200 bg-white p-6 rounded-[4px] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#044E31]">
            Account Profile &amp; Security
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage identity metadata, rotate credentials, and inspect active refresh sessions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role={user?.role} />
          <StatusBadge status={user?.accountStatus} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="border border-slate-200 bg-white p-6 rounded-[4px]">
          <h2 className="font-display text-base font-bold text-[#044E31]">Identity Details</h2>
          {profileFeedback ? (
            <div
              role="status"
              className={`mt-4 rounded-[4px] border p-3 text-sm ${
                profileFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-[#991B1B]'
              }`}
            >
              {profileFeedback.message}
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setProfileFeedback(null);
              profileMutation.mutate(profileForm);
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#044E31]">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#044E31]">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-dept" className="block text-xs font-semibold text-[#044E31]">
                  Department
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={profileForm.department}
                  onChange={(e) => setProfileForm((p) => ({ ...p, department: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-desig" className="block text-xs font-semibold text-[#044E31]">
                  Designation
                </label>
                <input
                  id="prof-desig"
                  type="text"
                  value={profileForm.designation}
                  onChange={(e) => setProfileForm((p) => ({ ...p, designation: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={profileMutation.isPending}
              className="rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
            >
              {profileMutation.isPending ? 'Saving...' : 'Update Profile'}
            </button>
          </form>
        </section>

        <section className="border border-slate-200 bg-white p-6 rounded-[4px]">
          <h2 className="font-display text-base font-bold text-[#044E31]">Change Password</h2>
          {passwordFeedback ? (
            <div
              role="status"
              className={`mt-4 rounded-[4px] border p-3 text-sm ${
                passwordFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-[#991B1B]'
              }`}
            >
              {passwordFeedback.message}
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPasswordFeedback(null);
              passwordMutation.mutate(passwordForm);
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <label htmlFor="curr-pw" className="block text-xs font-semibold text-[#044E31]">
                Current Password
              </label>
              <input
                id="curr-pw"
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="new-pw" className="block text-xs font-semibold text-[#044E31]">
                New Password
              </label>
              <input
                id="new-pw"
                type="password"
                required
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">
                Minimum 8 characters with uppercase, lowercase, and one digit.
              </p>
            </div>

            <button
              type="submit"
              disabled={passwordMutation.isPending}
              className="rounded-[4px] bg-[#044E31] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5B40] disabled:opacity-60 cursor-pointer"
            >
              {passwordMutation.isPending ? 'Updating...' : 'Change Password'}
            </button>
          </form>
        </section>
      </div>

      <section className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#044E31]">Active Login Sessions</h2>
          </div>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="rounded-[4px] border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 cursor-pointer"
          >
            Sign Out All Devices
          </button>
        </div>

        {sessionsQuery.isLoading ? (
          <div className="p-6">
            <LoadingState label="Loading sessions..." />
          </div>
        ) : sessionsQuery.isError ? (
          <div className="p-6">
            <ErrorState
              message={getApiErrorMessage(sessionsQuery.error)}
              onRetry={() => sessionsQuery.refetch()}
            />
          </div>
        ) : sessionsQuery.data.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No active refresh sessions" />
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {sessionsQuery.data.map((sess) => (
              <div
                key={sess.id}
                className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Monitor className="h-4 w-4 text-slate-500 shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-[#044E31] truncate max-w-md">
                        {sess.userAgent}
                      </p>
                      {sess.isCurrent ? (
                        <span className="rounded-[3px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-[#16A34A]">
                          Current Session
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      IP: {sess.ipAddress || 'Local'} • Last active{' '}
                      {new Date(sess.lastUsedAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate(sess.id)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Revoke</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-bold text-[#044E31]">
            Personal Security &amp; Activity History
          </h2>
        </div>

        {activityQuery.isLoading ? (
          <div className="p-6">
            <LoadingState label="Loading activity..." />
          </div>
        ) : activityQuery.isError ? (
          <div className="p-6">
            <ErrorState message={getApiErrorMessage(activityQuery.error)} />
          </div>
        ) : activityQuery.data.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No personal activity logged yet" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-6 py-3 font-mono">Timestamp</th>
                  <th className="px-6 py-3 font-mono">Action</th>
                  <th className="px-6 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activityQuery.data.map((item) => (
                  <tr key={item._id}>
                    <td className="px-6 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-3 font-mono text-xs font-medium text-[#044E31] whitespace-nowrap">
                      {item.action}
                    </td>
                    <td className="px-6 py-3 text-slate-700">{item.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
