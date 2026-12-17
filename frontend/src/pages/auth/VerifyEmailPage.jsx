import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoadingState } from '../../components/common/StateBlocks';
import { api, getApiErrorMessage } from '../../lib/api';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const verifyQuery = useQuery({
    queryKey: ['verify-email', token],
    queryFn: async () => {
      const res = await api.post('/auth/verify-email', { token });
      return res.data;
    },
    enabled: Boolean(token),
    retry: false,
  });

  return (
    <div className="bg-[#F8FAFC] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-md border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
        <h1 className="font-display text-2xl font-bold text-[#0B1220]">Email Verification</h1>
        {!token ? (
          <div className="mt-4 text-sm text-slate-600 space-y-4">
            <p>No verification token was provided in the link.</p>
            <Link to="/login" className="inline-block font-semibold text-[#2563EB]">
              Go to Sign In
            </Link>
          </div>
        ) : verifyQuery.isLoading ? (
          <div className="mt-5">
            <LoadingState label="Verifying token..." />
          </div>
        ) : verifyQuery.isError ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-[4px] border border-red-200 bg-red-50 p-4 text-sm text-[#991B1B] flex items-start gap-2.5">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{getApiErrorMessage(verifyQuery.error, 'Verification token is invalid or expired.')}</span>
            </div>
            <Link to="/login" className="inline-block text-sm font-semibold text-[#2563EB]">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-[4px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{verifyQuery.data?.message || 'Email verified successfully.'}</span>
            </div>
            <Link
              to="/login"
              className="inline-block rounded-[4px] bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
