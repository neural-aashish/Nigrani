import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { getApiErrorMessage, getApiFieldErrors } from '../../lib/api';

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
  const { register } = useAuth();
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

  const needsDepartment = form.role === 'official' || form.role === 'auditor';

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage('');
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
      <div className="bg-[#F8FAFC] py-12 sm:py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-lg border border-amber-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <div className="flex items-center gap-2.5 text-[#B45309]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-xs font-medium uppercase">Pending Verification</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[#0B1220]">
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
              className="rounded-[4px] bg-[#0B1220] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1B2A44]"
            >
              Return to Sign In
            </Link>
            <Link
              to="/"
              className="rounded-[4px] border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1220] hover:bg-slate-50"
            >
              Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] py-12 sm:py-16 px-4 sm:px-6">
      <div className="mx-auto max-w-xl">
        <div className="border border-slate-200 bg-white p-6 sm:p-8 rounded-[4px]">
          <h1 className="font-display text-2xl font-bold text-[#0B1220]">Create Nigrani AI Account</h1>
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <span className="block text-sm font-medium text-[#0B1220]">Account Role</span>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {ROLE_OPTIONS.map((option) => {
                  const selected = form.role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`cursor-pointer rounded-[4px] border p-3 transition-colors ${
                        selected
                          ? 'border-[#2563EB] bg-blue-50/50'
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
                      <span className="block text-sm font-semibold text-[#0B1220]">{option.label}</span>
                      <span className="mt-1 block text-xs text-slate-600">{option.note}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#0B1220]">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                />
                {fieldErrors.name?.[0] ? (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.name[0]}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[#0B1220]">
                  Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                />
                {fieldErrors.phone?.[0] ? (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone[0]}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#0B1220]">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
              />
              {fieldErrors.email?.[0] ? (
                <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email[0]}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-[#0B1220]">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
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
                    <label htmlFor="reg-dept" className="block text-sm font-medium text-[#0B1220]">
                      Department
                    </label>
                    <input
                      id="reg-dept"
                      type="text"
                      required
                      value={form.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      placeholder="Public Works Department"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                    />
                    {fieldErrors.department?.[0] ? (
                      <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.department[0]}</p>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor="reg-desig" className="block text-sm font-medium text-[#0B1220]">
                      Designation
                    </label>
                    <input
                      id="reg-desig"
                      type="text"
                      value={form.designation}
                      onChange={(e) => updateField('designation', e.target.value)}
                      placeholder="Assistant Engineer"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-districts" className="block text-sm font-medium text-[#0B1220]">
                      Districts <span className="text-slate-400 font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-districts"
                      type="text"
                      value={form.districtsText}
                      onChange={(e) => updateField('districtsText', e.target.value)}
                      placeholder="Jaipur, Sikar"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-panchayats" className="block text-sm font-medium text-[#0B1220]">
                      Gram Panchayats <span className="text-slate-400 font-normal">(Comma-separated)</span>
                    </label>
                    <input
                      id="reg-panchayats"
                      type="text"
                      value={form.panchayatsText}
                      onChange={(e) => updateField('panchayatsText', e.target.value)}
                      placeholder="Bassi, Chaksu"
                      className="mt-1.5 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm text-[#0B1220] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Submitting registration...' : 'Create Account'}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600 flex items-center justify-between">
            <span>Already registered?</span>
            <Link to="/login" className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
