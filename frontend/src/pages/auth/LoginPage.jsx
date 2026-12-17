import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, KeyRound, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { api, getApiErrorCode, getApiErrorMessage } from '../../lib/api';

const JUDGE_IDS = [
  { role: 'Citizen', id: 'JUDGE-CITIZEN-01', note: 'Public records & geo-tagged evidence' },
  { role: 'Auditor', id: 'JUDGE-AUDITOR-01', note: 'Inspection queue & verification' },
  { role: 'Official', id: 'JUDGE-OFFICIAL-01', note: 'Project registration workspace' },
  { role: 'Admin', id: 'JUDGE-ADMIN-01', note: 'Create temporary judge accounts' },
];

export function LoginPage() {
  const { login, requestOtp, verifyOtp, demoLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const authConfigQuery = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => {
      const res = await api.get('/auth/config');
      return res.data?.data;
    },
    staleTime: 60000,
  });

  const otpEnabled = Boolean(authConfigQuery.data?.otpEnabled);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [mode, setMode] = useState('password');
  const [otpRequested, setOtpRequested] = useState(false);

  useEffect(() => {
    if (authConfigQuery.data && authConfigQuery.data.otpEnabled) {
      setMode('otp');
    }
  }, [authConfigQuery.data]);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorState, setErrorState] = useState(null);

  function goToRole(payload) {
    const redirectTo =
      location.state?.from?.pathname || ROLE_HOME_PATHS[payload?.user?.role] || '/profile';
    navigate(redirectTo, { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);
    setNotice('');
    if (!email.trim()) {
      setErrorState({ message: 'Enter the email address on your account.' });
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'password') {
        if (!password) throw new Error('Enter your password to continue.');
        goToRole(await login({ email: email.trim(), password }));
      } else if (!otpRequested) {
        await requestOtp({ email: email.trim(), purpose: 'login' });
        setOtpRequested(true);
        setNotice('If this email belongs to an active account, a 6 digit code is on its way.');
      } else {
        const response = await verifyOtp({ email: email.trim(), otp, purpose: 'login' });
        goToRole(response.data);
      }
    } catch (err) {
      setErrorState({
        code: getApiErrorCode(err),
        message: getApiErrorMessage(err, err.message || 'Unable to sign in. Try again.'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(accessId) {
    setSubmitting(true);
    setErrorState(null);
    setNotice('');
    try {
      goToRole(await demoLogin(accessId));
    } catch (err) {
      setErrorState({
        code: getApiErrorCode(err),
        message: getApiErrorMessage(err, 'Judge access is not available. Seed demo accounts first.'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function selectMode(nextMode) {
    setMode(nextMode);
    setOtpRequested(false);
    setOtp('');
    setErrorState(null);
    setNotice('');
  }

  const isPending = errorState?.code === 'ACCOUNT_PENDING_APPROVAL';

  return (
    <div
      className="min-h-full px-4 py-10 sm:px-6 sm:py-14"
      style={{
        background: 'linear-gradient(180deg, #EAF6EF 0%, #F6FAF8 35%, #FFFFFF 100%)',
      }}
    >
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_0.92fr] lg:items-start">
        <section className="rounded-[4px] bg-gradient-to-br from-[#044E31] via-[#065F46] to-[#0A6847] px-6 py-8 text-white sm:px-9 sm:py-10">
          <div className="flex items-center gap-2 font-mono text-xs text-emerald-200">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>JUDGE DEMONSTRATION ACCESS</span>
          </div>
          <h1 className="mt-4 max-w-lg font-display text-3xl font-semibold leading-tight sm:text-4xl">
            Open a role workspace with a judge ID.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-emerald-50/80">
            These IDs use seeded demonstration accounts. Citizen, auditor, and official views contain
            sample records. The administrator ID opens the demo account creator.
          </p>

          <div className="mt-7 border-t border-white/15">
            {JUDGE_IDS.map((item) => (
              <div key={item.id} className="flex flex-col gap-3 border-b border-white/15 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{item.role}</p>
                  <p className="mt-0.5 text-xs text-emerald-100/70">{item.note}</p>
                  <code className="mt-2 inline-block font-mono text-xs text-emerald-200">{item.id}</code>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(item.id)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-50"
                >
                  Open {item.role}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-emerald-100/65">
            Judge access is enabled for local development. On a hosted demo, enable it in the backend
            configuration and seed the demonstration accounts.
          </p>
        </section>

        <section className="border border-emerald-950/10 bg-white p-6 shadow-[0_18px_60px_-48px_rgba(7,60,42,0.4)] sm:p-8">
          <p className="font-mono text-xs text-emerald-800">NIGRANI AI / SECURE PORTAL</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#123B2B]">Sign in to your account</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Use a one time email code or your existing password.
          </p>

          <div className="mt-6 grid grid-cols-2 border-b border-slate-200" role="tablist" aria-label="Sign in method">
            <button type="button" role="tab" aria-selected={mode === 'password'} onClick={() => selectMode('password')} className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors cursor-pointer ${mode === 'password' ? 'border-[#059669] text-[#044E31]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              Password
            </button>
            <button type="button" role="tab" aria-selected={mode === 'otp'} onClick={() => selectMode('otp')} className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors cursor-pointer ${mode === 'otp' ? 'border-[#059669] text-[#044E31]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              Email code
            </button>
          </div>
          {mode === 'otp' && !otpEnabled && authConfigQuery.isFetched ? (
            <div className="mt-4 rounded-[4px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              One-time email code delivery requires <code className="font-mono">RESEND_API_KEY</code> in <code className="font-mono">backend/.env</code>. Use the <strong>Password</strong> tab or a <strong>Judge ID</strong> on the left.
            </div>
          ) : null}

          {errorState ? (
            <div role="alert" className={`mt-5 flex items-start gap-2.5 border p-3.5 text-sm ${isPending ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-900'}`}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorState.message}</span>
            </div>
          ) : null}
          {notice ? (
            <div role="status" className="mt-5 flex items-start gap-2.5 border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#123B2B]">Email address</label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="block w-full border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-[#123B2B] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none" />
              </div>
            </div>

            {mode === 'password' ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#123B2B]">Password</label>
                  <Link to="/forgot-password" className="text-xs font-medium text-emerald-800 hover:text-emerald-950">Forgot password?</Link>
                </div>
                <div className="relative mt-1.5">
                  <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="block w-full border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#123B2B] focus:border-emerald-700 focus:outline-none" />
                  <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-emerald-900">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : null}

            {mode === 'otp' && otpRequested ? (
              <div>
                <label htmlFor="login-otp" className="block text-sm font-medium text-[#123B2B]">6 digit email code</label>
                <input id="login-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className="mt-1.5 block w-full border border-slate-300 bg-white px-3.5 py-3 font-mono text-lg tracking-[0.35em] text-[#123B2B] placeholder:text-slate-300 focus:border-emerald-700 focus:outline-none" />
                <button type="button" onClick={() => { setOtpRequested(false); setOtp(''); setNotice(''); }} className="mt-2 text-xs font-medium text-emerald-800 hover:text-emerald-950">Change email address</button>
              </div>
            ) : null}

            <button type="submit" disabled={submitting} className="flex w-full items-center justify-center gap-2 bg-[#059669] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:opacity-60">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : mode === 'otp' ? <KeyRound className="h-4 w-4" aria-hidden="true" /> : null}
              <span>{submitting ? 'Please wait…' : mode === 'password' ? 'Sign in' : otpRequested ? 'Verify code' : 'Send sign-in code'}</span>
            </button>
            {mode === 'otp' && otpRequested ? (
              <button type="button" disabled={submitting} onClick={async () => {
                setSubmitting(true);
                setErrorState(null);
                try {
                  await requestOtp({ email: email.trim(), purpose: 'login' });
                  setNotice('A new code has been sent if this is an active account.');
                } catch (err) {
                  setErrorState({ message: getApiErrorMessage(err, 'Could not resend the code.') });
                } finally {
                  setSubmitting(false);
                }
              }} className="w-full py-1 text-xs font-medium text-emerald-800 hover:text-emerald-950 disabled:opacity-50">Resend code</button>
            ) : null}
          </form>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 text-sm text-slate-600">
            <span>New to Nigrani AI?</span>
            <Link to="/register" className="font-semibold text-emerald-800 hover:text-emerald-950">Create an account</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
