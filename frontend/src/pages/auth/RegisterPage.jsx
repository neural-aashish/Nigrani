import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, Loader2, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage, getApiFieldErrors } from '../../lib/api';

const ROLE_OPTIONS = [
  {
    value: 'citizen',
    label: 'Citizen',
    note: 'Immediate portal activation',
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

export function RegisterPage() {
  const { register, requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const authConfigQuery = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => {
      const res = await api.get('/auth/config');
      return res.data?.data;
    },
    staleTime: 60000,
  });
  const otpEnabled = Boolean(authConfigQuery.data?.otpEnabled);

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
  const [notice, setNotice] = useState('');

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
      if (otpEnabled) {
        if (!otpRequested) {
          await requestOtp({ email: form.email.trim(), purpose: 'register' });
          setOtpRequested(true);
          setNotice('If the email is available, a 6 digit code has been sent.');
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
        return;
      }

      const response = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        department: form.department.trim(),
        designation: form.designation.trim(),
        phone: form.phone.trim(),
        assignedDistricts,
        assignedPanchayats,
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
      <div
      className="py-12 sm:py-16 px-4 sm:px-6"
      style={{
        background: 'linear-gradient(180deg, #EAF6EF 0%, #F6FAF8 35%, #FFFFFF 100%)',
      }}
    >
        <div className="mx-auto max-w-lg border border-amber-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <div className="flex items-center gap-2.5 text-[#B45309]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-xs font-medium uppercase">Pending Verification</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[#044E31]">
            Registration submitted for approval
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{pendingNotice.message}</p>
          <div className="mt-5 rounded-[4px] border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-700 space-y-1">
            <p>Account Email: {pendingNotice.email}</p>
            <p>Requested Role: {pendingNotice.role}</p>
            <p>Status: pending</p>
          </div>
          <div className="mt-6 flex gap-3">
            <Link
              to="/login"
              className="rounded-[4px] bg-[#044E31] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5B40]"
            >
              Return to Sign In
            </Link>
            <Link
              to="/"
              className="rounded-[4px] border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#044E31] hover:bg-slate-50"
            >
              Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="py-12 sm:py-16 px-4 sm:px-6"
      style={{
        background: 'linear-gradient(180deg, #EAF6EF 0%, #F6FAF8 35%, #FFFFFF 100%)',
      }}
    >
      <div className="mx-auto max-w-xl">
        <div className="border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <h1 className="font-display text-2xl font-bold text-[#044E31]">Create Nigrani AI Account</h1>
          <p className="mt-2 text-sm text-slate-600">
            Citizens gain immediate portal access. Government officials and auditors undergo
            administrator verification before activation.
          </p>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 rounded-[4px] border border-red-200 bg-red-50 p-3.5 text-sm text-[#991B1B] flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {notice ? (
            <div role="status" className="mt-5 flex items-start gap-2.5 rounded-[4px] border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <span className="block text-sm font-medium text-[#044E31]">Account Role</span>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {ROLE_OPTIONS.map((option) => {
                  const selected = form.role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`cursor-pointer rounded-[4px] border p-3 transition-colors ${
                        selected
                          ? 'border-[#059669] bg-emerald-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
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
                      <span className="block text-sm font-semibold text-[#044E31]">{option.label}</span>
                      <span className="mt-1 block text-xs text-slate-600">{option.note}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#044E31]">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                />
                {fieldErrors.name?.[0] ? (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.name[0]}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[#044E31]">
                  Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                />
                {fieldErrors.phone?.[0] ? (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone[0]}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#044E31]">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
              />
              {fieldErrors.email?.[0] ? (
                <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email[0]}</p>
              ) : null}
            </div>

            {otpRequested ? (
              <div className="border-l-2 border-emerald-700 bg-emerald-50/70 p-4">
                <label htmlFor="reg-otp" className="block text-sm font-semibold text-[#123B2B]">
                  Verify your email
                </label>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Enter the 6 digit code sent to {form.email}. It expires in 10 minutes.
                </p>
                <input
                  id="reg-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="mt-3 block w-full rounded-[4px] border border-emerald-200 bg-white px-3.5 py-2.5 font-mono text-lg tracking-[0.35em] text-[#123B2B] placeholder:text-slate-300 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMessage('');
                    try {
                      await requestOtp({ email: form.email.trim(), purpose: 'register' });
                      setNotice('A new code has been sent if this email is available.');
                    } catch (err) {
                      setErrorMessage(getApiErrorMessage(err, 'Could not resend the code.'));
                    }
                  }}
                  className="mt-2 text-xs font-semibold text-emerald-800 hover:text-emerald-950"
                >
                  Resend code
                </button>
              </div>
            ) : null}

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-[#044E31]">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Minimum 8 characters with uppercase, lowercase, and at least one digit.</span>
              </p>
              {fieldErrors.password?.[0] ? (
                <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.password[0]}</p>
              ) : null}
            </div>

            {needsDepartment ? (
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-dept" className="block text-sm font-medium text-[#044E31]">
                      Department
                    </label>
                    <input
                      id="reg-dept"
                      type="text"
                      required
                      value={form.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      placeholder="Public Works Department"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                    />
                    {fieldErrors.department?.[0] ? (
                      <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.department[0]}</p>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor="reg-desig" className="block text-sm font-medium text-[#044E31]">
                      Designation
                    </label>
                    <input
                      id="reg-desig"
                      type="text"
                      value={form.designation}
                      onChange={(e) => updateField('designation', e.target.value)}
                      placeholder="Assistant Engineer"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-districts" className="block text-sm font-medium text-[#044E31]">
                      Districts <span className="text-slate-400 font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-districts"
                      type="text"
                      value={form.districtsText}
                      onChange={(e) => updateField('districtsText', e.target.value)}
                      placeholder="Jaipur, Sikar"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-panchayats" className="block text-sm font-medium text-[#044E31]">
                      Gram Panchayats <span className="text-slate-400 font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-panchayats"
                      type="text"
                      value={form.panchayatsText}
                      onChange={(e) => updateField('panchayatsText', e.target.value)}
                      placeholder="Bassi, Chaksu"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#044E31] focus:border-[#059669] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>
                {submitting
                  ? 'Please wait…'
                  : otpEnabled
                    ? otpRequested
                      ? 'Verify code & create account'
                      : 'Send code to verify email'
                    : 'Create Account'}
              </span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600 flex items-center justify-between">
            <span>Already registered?</span>
            <Link to="/login" className="font-semibold text-[#059669] hover:text-[#047857]">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
