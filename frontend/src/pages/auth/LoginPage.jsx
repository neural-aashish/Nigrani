import { AlertCircle, Clock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { getApiErrorCode, getApiErrorMessage } from '../../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);

    if (!email.trim() || !password) {
      setErrorState({
        code: 'CLIENT_VALIDATION',
        message: 'Enter both your email address and password.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = await login({ email: email.trim(), password });
      const redirectTo =
        location.state?.from?.pathname || ROLE_HOME_PATHS[payload.user?.role] || '/profile';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorState({
        code: getApiErrorCode(err),
        message: getApiErrorMessage(err, 'Unable to sign in. Check your credentials.'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isPending = errorState?.code === 'ACCOUNT_PENDING_APPROVAL';

  return (
    <div className="bg-[#F8FAFC] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-md">
        <div className="border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <h1 className="font-display text-2xl font-bold text-[#0B1220]">Sign In to Nigrani AI</h1>
          <p className="mt-2 text-sm text-slate-600">
            Access your role workspace for officials, auditors, citizens, or administrators.
          </p>

          {errorState ? (
            <div
              role="alert"
              className={`mt-5 rounded-[4px] border p-3.5 text-sm flex items-start gap-2.5 ${
                isPending
                  ? 'border-amber-200 bg-amber-50 text-[#92400E]'
                  : 'border-red-200 bg-red-50 text-[#991B1B]'
              }`}
            >
              {isPending ? (
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
              )}
              <span>{errorState.message}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#0B1220]">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@department.gov.in"
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1220] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#0B1220]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-[4px] border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600 flex items-center justify-between">
            <span>Need an account?</span>
            <Link to="/register" className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
              Register here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
