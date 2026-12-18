import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { OtpCodeInput } from '../../components/auth/OtpCodeInput';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorCode, getApiErrorMessage } from '../../lib/api';

const AUTHOR_ACCOUNT = {
  id: 'AUTHOR-NIGRANI-01',
  role: 'Author Master ID',
  note: 'Opens the Fake User & Judge ID Generator to showcase any role to reviewers',
};

const JUDGE_IDS = [
  { role: 'Citizen', id: 'JUDGE-CITIZEN-01', note: 'Public records, satellite passes & geo-tagged photos' },
  { role: 'Auditor', id: 'JUDGE-AUDITOR-01', note: 'Satellite evidence verification & anomaly triage' },
  { role: 'Official', id: 'JUDGE-OFFICIAL-01', note: 'Project registration & fund tranche updates' },
  { role: 'Admin', id: 'JUDGE-ADMIN-01', note: 'Demo governance overview & Judge ID studio' },
];

export function LoginPage() {
  const { login, requestOtp, verifyOtp, demoLogin } = useAuth();
  const { tx } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialAccessId = searchParams.get('accessId') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [accessIdInput, setAccessIdInput] = useState(initialAccessId);
  const [mode, setMode] = useState(initialAccessId ? 'id' : 'otp');
  const [otpRequested, setOtpRequested] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorState, setErrorState] = useState(null);

  const authConfigQuery = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => {
      const res = await api.get('/auth/config');
      return res.data?.data;
    },
    staleTime: 60000,
    retry: 1,
  });

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  function goToRole(payload, customTarget = null) {
    const defaultHome = ROLE_HOME_PATHS[payload?.user?.role] || '/profile';
    const redirectTo = customTarget || location.state?.from?.pathname || defaultHome;
    navigate(redirectTo, { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);
    setNotice('');

    if (mode === 'id') {
      const cleanId = accessIdInput.trim().toUpperCase();
      if (!cleanId) {
        setErrorState({ message: 'Enter an Author ID or Judge Access ID (e.g. AUTHOR-NIGRANI-01).' });
        return;
      }
      setSubmitting(true);
      try {
        const payload = await demoLogin(cleanId);
        const dest = cleanId.startsWith('AUTHOR-') ? '/admin/demo-users' : null;
        goToRole(payload, dest);
      } catch (err) {
        setErrorState({
          code: getApiErrorCode(err),
          message: getApiErrorMessage(err, 'That Author or Judge ID is not active.'),
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim()) {
      setErrorState({ message: 'Enter the email address on your account.' });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'password') {
        if (!password) {
          setErrorState({ message: 'Enter your password to continue.' });
          setSubmitting(false);
          return;
        }
        goToRole(await login({ email: email.trim(), password }));
      } else if (!otpRequested) {
        const res = await requestOtp({ email: email.trim(), purpose: 'login' });
        setOtpRequested(true);
        setCooldownSec(res?.data?.cooldownSeconds || 30);
        setNotice(`A random 6-digit verification code was sent to ${email.trim()} via Resend.`);
      } else {
        if (otp.length !== 6) {
          setErrorState({ message: 'Enter all 6 digits of your email verification code.' });
          setSubmitting(false);
          return;
        }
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

  async function handleDemoLogin(accessId, openAuthorStudio = false) {
    setSubmitting(true);
    setErrorState(null);
    setNotice('');
    try {
      const payload = await demoLogin(accessId);
      goToRole(payload, openAuthorStudio ? '/admin/demo-users' : null);
    } catch (err) {
      setErrorState({
        code: getApiErrorCode(err),
        message: getApiErrorMessage(
          err,
          'Demo account not seeded yet. Run `npm run seed:users` in backend/.'
        ),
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
  const resendReady = authConfigQuery.data?.resendConfigured;

  return (
    <div className="min-h-full surface-hero-emerald-white px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-start animate-settle">
        {/* LEFT: FROSTED WHITE & EMERALD AUTHENTICATION PANEL */}
        <section className="border border-[#D1FAE5] bg-white/95 p-6 rounded-3xl sm:p-8 shadow-[0_24px_60px_-24px_rgba(3,54,36,0.2)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-[#047857]">Portal Authentication</span>
            {authConfigQuery.isSuccess ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-[11px] ${
                  resendReady
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                    : 'border-amber-200 bg-amber-50 text-[#B45309]'
                }`}
              >
                {resendReady ? 'Resend OTP Live' : 'Set RESEND_API_KEY in backend/.env'}
              </span>
            ) : null}
          </div>

          <div className="mt-4 flex items-center gap-4">
            <img
              src="/nigrani-logo.png"
              width={485}
              height={629}
              alt="Nigrani"
              className="h-14 w-auto shrink-0 object-contain"
            />
            <div>
              <h1 className="font-editorial text-3xl font-semibold text-[#033624]">
                {tx('Sign in to Nigrani', 'निगरानी पोर्टल में लॉगिन करें')}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#435A4F]">
                {tx(
                  'Verify with a random 6-digit Resend OTP, your password, or an Author / Judge ID.',
                  '6-अंकीय Resend OTP कोड, पासवर्ड या ऑथर / जज आईडी से प्रवेश करें।'
                )}
              </p>
            </div>
          </div>

          <div
            className="mt-6 grid grid-cols-3 border-b border-[#DCE7E0]"
            role="tablist"
            aria-label="Sign in method"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'otp'}
              onClick={() => selectMode('otp')}
              className={`border-b-2 px-2 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'otp'
                  ? 'border-[#047857] text-[#033624]'
                  : 'border-transparent text-[#435A4F] hover:text-[#092218]'
              }`}
            >
              Resend OTP
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'password'}
              onClick={() => selectMode('password')}
              className={`border-b-2 px-2 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'password'
                  ? 'border-[#047857] text-[#033624]'
                  : 'border-transparent text-[#435A4F] hover:text-[#092218]'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'id'}
              onClick={() => selectMode('id')}
              className={`border-b-2 px-2 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'id'
                  ? 'border-[#047857] text-[#033624]'
                  : 'border-transparent text-[#435A4F] hover:text-[#092218]'
              }`}
            >
              Author / Judge ID
            </button>
          </div>

          {errorState ? (
            <div
              role="alert"
              className={`mt-5 flex items-start gap-2.5 rounded-[4px] border p-3.5 text-sm ${
                isPending
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-[#991B1B]'
              }`}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorState.message}</span>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm text-[#064E3B]"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'id' ? (
              <div>
                <label htmlFor="login-access-id" className="block text-sm font-medium text-[#092218]">
                  Author ID or Judge Access ID
                </label>
                <div className="relative mt-1.5">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#435A4F]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-access-id"
                    type="text"
                    required
                    value={accessIdInput}
                    onChange={(e) => setAccessIdInput(e.target.value.toUpperCase())}
                    placeholder="AUTHOR-NIGRANI-01 or JUDGE-CIT-XXXXXX"
                    className="block w-full rounded-[4px] border border-[#DCE7E0] bg-white py-2.5 pl-10 pr-3 font-mono text-sm text-[#092218] placeholder:text-[#435A4F]/50 focus:border-[#047857] focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-xs text-[#435A4F]">
                  Enter any generated Judge ID from the Author Studio, or click a quick-access ID on
                  the right.
                </p>
              </div>
            ) : (
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-[#092218]">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#435A4F]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={mode === 'otp' && otpRequested}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="block w-full rounded-[4px] border border-[#DCE7E0] bg-white py-2.5 pl-10 pr-3 text-sm text-[#092218] placeholder:text-[#435A4F]/50 focus:border-[#047857] focus:outline-none disabled:bg-[#F7FAF8]"
                  />
                </div>
              </div>
            )}

            {mode === 'password' ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#092218]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#047857] hover:text-[#033624]"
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
                    className="block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#435A4F] hover:text-[#033624] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : null}

            {mode === 'otp' && otpRequested ? (
              <div className="border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 rounded-[4px] space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-otp" className="block text-sm font-semibold text-[#064E3B]">
                    Enter 6-digit email code
                  </label>
                  <span className="font-mono text-xs text-[#047857]">Expires in 10 min</span>
                </div>
                <OtpCodeInput
                  id="login-otp"
                  value={otp}
                  onChange={setOtp}
                  disabled={submitting}
                />
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpRequested(false);
                      setOtp('');
                      setNotice('');
                    }}
                    className="font-medium text-[#064E3B] hover:underline cursor-pointer"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={submitting || cooldownSec > 0}
                    onClick={async () => {
                      setSubmitting(true);
                      setErrorState(null);
                      try {
                        const res = await requestOtp({ email: email.trim(), purpose: 'login' });
                        setCooldownSec(res?.data?.cooldownSeconds || 30);
                        setNotice('A fresh random 6-digit code was sent via Resend.');
                      } catch (err) {
                        setErrorState({
                          message: getApiErrorMessage(err, 'Could not resend the code.'),
                        });
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="font-semibold text-[#047857] hover:text-[#033624] disabled:opacity-50 cursor-pointer"
                  >
                    {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : 'Resend code'}
                  </button>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full surface-emerald-pill px-5 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.985] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'Please wait…'
                  : mode === 'id'
                    ? 'Enter Workspace with ID'
                    : mode === 'password'
                      ? 'Sign In'
                      : otpRequested
                        ? 'Verify Code & Sign In'
                        : 'Send 6-Digit Code via Resend'}
              </span>
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#DCE7E0] pt-5 text-sm text-[#435A4F]">
            <span>New to Nigrani?</span>
            <Link to="/register" className="font-semibold text-[#047857] hover:text-[#033624]">
              Create account with Resend OTP →
            </Link>
          </div>
        </section>

        {/* RIGHT: DEEP EMERALD GRADIENT AUTHOR & JUDGE SHOWCASE ACCESS */}
        <section className="border border-emerald-950 surface-sidebar-emerald px-6 py-8 text-white rounded-3xl sm:px-8 sm:py-9 space-y-6 shadow-[0_24px_56px_-24px_rgba(3,54,36,0.45)]">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#6EE7B7]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Hackathon Showcase · Author &amp; Judge Access</span>
            </div>
            <h2 className="mt-3 font-editorial text-3xl font-semibold leading-tight sm:text-4xl">
              Launch Author Studio or preview Judge views
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-emerald-100/80">
              Sign in with the Author Master ID to create fake Citizen, Auditor, and Official users
              and distribute unique Judge IDs during your presentation.
            </p>
          </div>

          {/* Dedicated Author ID Highlight */}
          <div className="border border-emerald-400/40 bg-white/10 p-5 rounded-2xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#6EE7B7]">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{AUTHOR_ACCOUNT.role}</span>
              </div>
              <p className="mt-1 font-mono text-base font-bold text-white">{AUTHOR_ACCOUNT.id}</p>
              <p className="mt-1 text-xs text-emerald-100/80">{AUTHOR_ACCOUNT.note}</p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin(AUTHOR_ACCOUNT.id, true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#033624] transition-colors hover:bg-[#ECFDF5] active:scale-[0.985] disabled:opacity-50 cursor-pointer"
            >
              <span>Open Author Studio</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="border-t border-emerald-800/80 divide-y divide-emerald-800/80">
            {JUDGE_IDS.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <p className="text-sm font-semibold text-white">{item.role}</p>
                    <code className="rounded-[2px] bg-[#04412B] border border-emerald-800 px-2 py-0.5 font-mono text-xs text-[#6EE7B7]">
                      {item.id}
                    </code>
                  </div>
                  <p className="mt-1 text-xs text-emerald-100/75">{item.note}</p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(item.id, false)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-emerald-500/70 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-50 cursor-pointer"
                >
                  <span>Enter {item.role}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
