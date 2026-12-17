import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setResult({
        message: res.data?.message,
        smtpConfigured: res.data?.data?.smtpConfigured,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to process password reset request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#F8FAFC] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-md border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
        <h1 className="font-display text-2xl font-bold text-[#0B1220]">Password Recovery</h1>
        <p className="mt-2 text-sm text-slate-600">
          Request a password reset token for an active Nigrani AI account.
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

        {result ? (
          <div
            role="status"
            className={`mt-5 rounded-[4px] border p-4 text-sm space-y-2 ${
              result.smtpConfigured
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{result.message}</span>
            </div>
            <p className="text-xs">
              Already have a reset token?{' '}
              <Link to="/reset-password" className="underline font-semibold">
                Enter reset token here
              </Link>
              .
            </p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <div>
            <label htmlFor="forgot-email" className="block text-sm font-medium text-[#0B1220]">
              Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            <span>{submitting ? 'Submitting...' : 'Request Reset Link'}</span>
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-sm flex items-center justify-between">
          <Link to="/login" className="font-medium text-slate-600 hover:text-[#0B1220]">
            Back to Sign In
          </Link>
          <Link to="/reset-password" className="font-medium text-[#2563EB] hover:text-[#1D4ED8]">
            Have a token?
          </Link>
        </div>
      </div>
    </div>
  );
}
