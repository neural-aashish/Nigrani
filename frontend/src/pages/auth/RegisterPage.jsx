import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, Loader2, MailCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { OtpCodeInput } from '../../components/auth/OtpCodeInput';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage, getApiFieldErrors } from '../../lib/api';

const ROLE_OPTIONS = [
  {
    value: 'citizen',
    label: 'Citizen',
    note: 'Immediate portal + satellite evidence access',
  },
  {
    value: 'official',
    label: 'Government Official',
    note: 'Requires administrator approval',
  },
  {
    value: 'auditor',
    label: 'Auditor',
    note: 'Requires administrator approval',
  },
];

function validatePasswordLocal(pw) {
  if (pw.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(pw)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(pw)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(pw)) return 'Password must include at least one number.';
  return null;
}

export function RegisterPage() {
  const { requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'citizen',
    department: '',
    designation: '',
    phone: '',
    districtsText: '',
    panchayatsText: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [pendingNotice, setPendingNotice] = useState(null);
  const [otpRequested, setOtpRequested] = useState(false);
  const [otp, setOtp] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [notice, setNotice] = useState('');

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

  const needsDepartment = form.role === 'official' || form.role === 'auditor';

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage('');
    setNotice('');
    setFieldErrors({});

    if (form.name.trim().length < 2) {
      setFieldErrors({ name: ['Name must be at least 2 characters'] });
      return;
    }
    if (!form.email.trim()) {
      setFieldErrors({ email: ['Valid email address is required'] });
      return;
    }
    const pwErr = validatePasswordLocal(form.password);
    if (pwErr) {
      setFieldErrors({ password: [pwErr] });
      return;
    }
    if (needsDepartment && !form.department.trim()) {
      setFieldErrors({ department: ['Department is required for official and auditor accounts'] });
      return;
    }

    const assignedDistricts = form.districtsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const assignedPanchayats = form.panchayatsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      if (!otpRequested) {
        const res = await requestOtp({ email: form.email.trim(), purpose: 'register' });
        setOtpRequested(true);
        setCooldownSec(res?.data?.cooldownSeconds || 30);
        setNotice(`A random 6-digit verification code was sent to ${form.email.trim()} via Resend.`);
        return;
      }

      if (otp.length !== 6) {
        setErrorMessage('Enter all 6 digits of the email verification code.');
        return;
      }

      const response = await verifyOtp({
        email: form.email.trim(),
        otp,
        purpose: 'register',
        registration: {
          name: form.name.trim(),
          password: form.password,
          role: form.role,
          department: form.department.trim(),
          designation: form.designation.trim(),
          phone: form.phone.trim(),
          assignedDistricts,
          assignedPanchayats,
        },
      });

      const payload = response?.data;
      if (payload?.requiresApproval) {
        setPendingNotice({
          email: payload.user?.email,
          role: payload.user?.role,
          message: response.message,
        });
      } else {
        navigate(ROLE_HOME_PATHS[payload?.user?.role] || '/citizen/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Registration failed. Review your entries.'));
      setFieldErrors(getApiFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (pendingNotice) {
    return (
      <div className="bg-[#F7FAF8] py-12 sm:py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-lg border border-amber-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <div className="flex items-center gap-2.5 text-[#B45309]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-xs font-medium">Pending Administrator Verification</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[#092218]">
            Registration submitted for approval
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#435A4F]">{pendingNotice.message}</p>
          <div className="mt-5 rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-4 font-mono text-xs text-[#092218] space-y-1">
            <p>Account Email: {pendingNotice.email}</p>
            <p>Requested Role: {pendingNotice.role}</p>
            <p>Status: pending</p>
          </div>
          <div className="mt-6 flex gap-3">
            <Link
              to="/login"
              className="rounded-[4px] bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46]"
            >
              Return to Sign In
            </Link>
            <Link
              to="/"
              className="rounded-[4px] border border-[#DCE7E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#092218] hover:bg-[#F2F8F5]"
            >
              Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const resendReady = authConfigQuery.data?.resendConfigured;

  return (
    <div className="bg-[#F7FAF8] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-xl animate-settle">
        <div className="border border-[#DCE7E0] bg-white p-6 sm:p-8 rounded-[4px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-[#047857]">Resend OTP Registration</span>
            {authConfigQuery.isSuccess ? (
              <span
                className={`rounded-[3px] border px-2 py-0.5 font-mono text-[11px] ${
                  resendReady
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                    : 'border-amber-200 bg-amber-50 text-[#B45309]'
                }`}
              >
                {resendReady ? 'Resend Email Ready' : 'Set RESEND_API_KEY in backend/.env'}
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex items-center gap-4">
            <img
              src="/nigrani-logo.png"
              width={485}
              height={629}
              alt="Nigrani"
              className="h-14 w-auto shrink-0 object-contain"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#092218]">
                Create Nigrani Account
              </h1>
              <p className="mt-1 text-sm text-[#435A4F]">
                Citizens activate immediately after Resend email OTP verification. Officials and auditors
                await administrator approval.
              </p>
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 rounded-[4px] border border-red-200 bg-red-50 p-3.5 text-sm text-[#991B1B] flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B91C1C]" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm text-[#064E3B]"
            >
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <span className="block text-sm font-medium text-[#092218]">Account Role</span>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {ROLE_OPTIONS.map((option) => {
                  const selected = form.role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`cursor-pointer rounded-[4px] border p-3 transition-colors ${
                        selected
                          ? 'border-[#047857] bg-[#ECFDF5]'
                          : 'border-[#DCE7E0] bg-white hover:border-[#047857]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={selected}
                        onChange={(e) => updateField('role', e.target.value)}
                        className="sr-only"
                      />
                      <span className="block text-sm font-semibold text-[#092218]">{option.label}</span>
                      <span className="mt-1 block text-xs text-[#435A4F]">{option.note}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#092218]">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                />
                {fieldErrors.name?.[0] ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.name[0]}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[#092218]">
                  Phone Number <span className="text-[#435A4F] font-normal">(Optional)</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#092218]">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                disabled={otpRequested}
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none disabled:bg-[#F7FAF8]"
              />
              {fieldErrors.email?.[0] ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.email[0]}</p>
              ) : null}
            </div>

            {otpRequested ? (
              <div className="border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 rounded-[4px] space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="reg-otp" className="block text-sm font-semibold text-[#064E3B]">
                    Verify 6-digit email code
                  </label>
                  <span className="font-mono text-xs text-[#047857]">Expires in 10 min</span>
                </div>
                <p className="text-xs leading-relaxed text-[#435A4F]">
                  Sent to {form.email} via Resend.
                </p>
                <OtpCodeInput id="reg-otp" value={otp} onChange={setOtp} disabled={submitting} />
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
                      setErrorMessage('');
                      try {
                        const res = await requestOtp({
                          email: form.email.trim(),
                          purpose: 'register',
                        });
                        setCooldownSec(res?.data?.cooldownSeconds || 30);
                        setNotice('A fresh random 6-digit code was sent via Resend.');
                      } catch (err) {
                        setErrorMessage(getApiErrorMessage(err, 'Could not resend the code.'));
                      }
                    }}
                    className="font-semibold text-[#047857] hover:text-[#033624] disabled:opacity-50 cursor-pointer"
                  >
                    {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : 'Resend code'}
                  </button>
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-[#092218]">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#435A4F]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                <span>Minimum 8 characters with uppercase, lowercase, and one digit.</span>
              </p>
              {fieldErrors.password?.[0] ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.password[0]}</p>
              ) : null}
            </div>

            {needsDepartment ? (
              <div className="border-t border-[#DCE7E0] pt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-dept" className="block text-sm font-medium text-[#092218]">
                      Department
                    </label>
                    <input
                      id="reg-dept"
                      type="text"
                      required
                      value={form.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      placeholder="Public Works Department"
                      className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                    />
                    {fieldErrors.department?.[0] ? (
                      <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.department[0]}</p>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor="reg-desig" className="block text-sm font-medium text-[#092218]">
                      Designation
                    </label>
                    <input
                      id="reg-desig"
                      type="text"
                      value={form.designation}
                      onChange={(e) => updateField('designation', e.target.value)}
                      placeholder="Assistant Engineer"
                      className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-districts" className="block text-sm font-medium text-[#092218]">
                      Districts <span className="text-[#435A4F] font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-districts"
                      type="text"
                      value={form.districtsText}
                      onChange={(e) => updateField('districtsText', e.target.value)}
                      placeholder="Jaipur, Sikar"
                      className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-panchayats" className="block text-sm font-medium text-[#092218]">
                      Gram Panchayats <span className="text-[#435A4F] font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-panchayats"
                      type="text"
                      value={form.panchayatsText}
                      onChange={(e) => updateField('panchayatsText', e.target.value)}
                      placeholder="Bassi, Chaksu"
                      className="mt-1.5 block w-full rounded-[4px] border border-[#DCE7E0] px-3.5 py-2 text-sm text-[#092218] focus:border-[#047857] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-3 text-sm font-semibold text-white hover:bg-[#065F46] active:scale-[0.985] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>
                {submitting
                  ? 'Please wait…'
                  : otpRequested
                    ? 'Verify OTP & Create Account'
                    : 'Send 6-Digit Code via Resend'}
              </span>
            </button>
          </form>

          <div className="mt-6 border-t border-[#DCE7E0] pt-5 text-sm text-[#435A4F] flex items-center justify-between">
            <span>Already registered?</span>
            <Link to="/login" className="font-semibold text-[#047857] hover:text-[#033624]">
              Sign In or Use Judge ID →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
