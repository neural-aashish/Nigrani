import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../lib/api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneMessage, setDoneMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setDoneMessage('');

    if (!token.trim() || !newPassword) {
      setError('Both reset token and new password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      setDoneMessage(res.data?.message || 'Password updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset password.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#F6FAF8] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-md border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
        <h1 className="font-display text-2xl font-bold text-[#044E31]">Set New Password</h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your recovery token and choose a new password. All existing sessions will be signed out.
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-[4px] border border-red-200 bg-red-50 p-3.5 text-sm text-[#991B1B] flex items-start gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {doneMessage ? (
          <div
            role="status"
            className="mt-5 rounded-[4px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-3"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{doneMessage}</span>
            </div>
            <Link
              to="/login"
              className="inline-block rounded-[4px] bg-[#044E31] px-4 py-2 text-xs font-semibold text-white"
            >
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="reset-token" className="block text-sm font-medium text-[#044E31]">
                Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-[#044E31] focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reset-password" className="block text-sm font-medium text-[#044E31]">
                New Password
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Minimum 8 characters with uppercase, lowercase, and at least one number.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Updating...' : 'Reset Password'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
