import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

const ACCOUNTABILITY_PROBLEMS = [
  {
    code: '01',
    title: 'False project completion claims',
    mechanism:
      'Completion requires chronological before, during, and after visual evidence inspected against reported progress before final sign-off.',
  },
  {
    code: '02',
    title: 'Reuse of construction photographs',
    mechanism:
      'SHA-256 exact checksums and perceptual hashing flag reused or visually similar photographs across project updates without assuming guilt.',
  },
  {
    code: '03',
    title: 'Financial irregularities',
    mechanism:
      'Sanctioned budgets, released funds, invoices, and utilization percentages are cross-checked against physical construction stage reports.',
  },
  {
    code: '04',
    title: 'Geographical inconsistencies',
    mechanism:
      'Browser GPS captures and available EXIF metadata are measured against registered project coordinates rather than trusted blindly.',
  },
  {
    code: '05',
    title: 'Lack of public transparency',
    mechanism:
      'Citizens can inspect disclosed project status, budgets, approved photographs, and submit verifiable complaints with tracking IDs.',
  },
  {
    code: '06',
    title: 'Manual audit bottlenecks',
    mechanism:
      'Explainable 0–100 risk scores prioritize physical inspections and produce downloadable project and Panchayat audit reports.',
  },
  {
    code: '07',
    title: 'Delayed project execution',
    mechanism:
      'Timeline monitoring compares planned completion dates with verified physical milestones to surface overdue public works early.',
  },
];

const ROLE_SPECIFICATIONS = [
  {
    role: 'Government Official',
    gate: 'Requires Administrator Approval',
    summary:
      'Registers public infrastructure projects, submits budgets, uploads geo-tagged construction evidence, records invoices, and responds to citizen complaints.',
    constraint: 'Cannot delete submitted evidence, alter audit logs, or clear audit flags.',
  },
  {
    role: 'Auditor',
    gate: 'Requires Administrator Approval',
    summary:
      'Examines assigned projects, reviews AI similarity and metadata warnings, compares before-and-after imagery, conducts physical inspections, and issues audit reports.',
    constraint: 'AI flags serve as review signals; final audit decisions rest on documented evidence.',
  },
  {
    role: 'Citizen',
    gate: 'Immediate Portal Activation',
    summary:
      'Searches public infrastructure works by village, Panchayat, block, or district, reviews public expenditure, and files tracked complaints with photographs.',
    constraint: 'Public disclosure protects citizen privacy and restricts sensitive internal records.',
  },
  {
    role: 'Administrator',
    gate: 'Provisioned Governance Role',
    summary:
      'Approves official and auditor accounts, assigns geographical jurisdictions, manages system activity logs, and maintains risk-scoring configuration.',
    constraint: 'Every administrative status change is captured in an immutable ActivityLog.',
  },
];

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      const res = await api.get('/health');
      return res.data?.data;
    },
    retry: 1,
    staleTime: 30000,
  });

  const health = healthQuery.data;

  return (
    <div className="bg-[#F8FAFC]">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7 animate-settle">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B1220] sm:text-5xl leading-[1.08]">
                Public infrastructure verified by evidence, not status toggles.
              </h1>
              <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600">
                <strong className="font-semibold text-[#0B1220]">
                  Every Project. Every Rupee. Every Ground Reality.
                </strong>{' '}
                Nigrani AI connects project registration, geographical coordinates, site photographs,
                expenditure ledgers, and audit verification into one accountable platform.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {isAuthenticated && user ? (
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    className="inline-flex items-center gap-2 rounded-[4px] bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
                  >
                    <span>Continue to {user.role} workspace</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-2 rounded-[4px] bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
                    >
                      <span>Sign In to Portal</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/register"
                      className="inline-flex items-center rounded-[4px] border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1220] hover:bg-slate-50 transition-colors"
                    >
                      Register Account
                    </Link>
                  </>
                )}
                <Link
                  to="/projects"
                  className="inline-flex items-center rounded-[4px] border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#0B1220] hover:bg-slate-50 transition-colors"
                >
                  Explore Public Projects
                </Link>
                <Link
                  to="/about"
                  className="inline-flex items-center rounded-[4px] px-4 py-3 text-sm font-medium text-slate-700 hover:text-[#2563EB] transition-colors"
                >
                  Read System Architecture
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="border border-slate-800 bg-[#0B1220] text-white rounded-[4px] overflow-hidden">
                <div className="border-b border-slate-800 px-5 py-3.5 flex items-center justify-between">
                  <span className="font-mono text-xs font-medium text-slate-300">
                    LIVE SYSTEM TELEMETRY
                  </span>
                  <span className="font-mono text-xs text-[#60A5FA]">
                    {health?.phase || 'Phase 1 — Foundation'}
                  </span>
                </div>

                <div className="divide-y divide-slate-800">
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-white">Express API Server</p>
                      <p className="font-mono text-xs text-slate-400">
                        {health ? `Uptime ${health.uptimeSeconds}s` : 'Checking endpoint'}
                      </p>
                    </div>
                    {healthQuery.isLoading ? (
                      <span className="font-mono text-xs text-slate-400">Checking...</span>
                    ) : healthQuery.isError ? (
                      <StatusBadge status="disconnected" />
                    ) : (
                      <StatusBadge status="active" />
                    )}
                  </div>

                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-white">MongoDB Primary Store</p>
                      <p className="font-mono text-xs text-slate-400">
                        {health?.database?.database
                          ? `${health.database.database} (${health.database.pingMs}ms ping)`
                          : 'Users, Sessions, ActivityLogs'}
                      </p>
                    </div>
                    <StatusBadge status={health?.database?.status || (healthQuery.isError ? 'disconnected' : 'pending')} />
                  </div>

                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-white">FastAPI AI Microservice</p>
                      <p className="font-mono text-xs text-slate-400">
                        OpenCV, ImageHash, Scikit-learn
                      </p>
                    </div>
                    <StatusBadge status={health?.aiService?.status || 'unreachable'} />
                  </div>
                </div>

                <div className="border-t border-slate-800 bg-[#111B2E] px-5 py-3.5 text-xs text-slate-300 leading-relaxed">
                  Phase 1 establishes JWT authentication, refresh token rotation, server-side RBAC,
                  official account vetting, and immutable activity logging before project modules go live.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-[#0B1220] sm:text-3xl">
            Seven accountability gaps this platform closes
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
            Every workflow connects financial records, site coordinates, and photographic history so
            claims cannot bypass verification.
          </p>
        </div>

        <div className="mt-8 border-t border-l border-slate-200 grid md:grid-cols-2 lg:grid-cols-6 bg-white">
          {ACCOUNTABILITY_PROBLEMS.map((item, idx) => {
            const spanClass =
              idx === 0
                ? 'md:col-span-2 lg:col-span-4 bg-slate-50/70'
                : idx === 1
                  ? 'lg:col-span-2'
                  : idx >= 5
                    ? 'lg:col-span-3'
                    : 'lg:col-span-2';
            return (
              <div key={item.code} className={`border-r border-b border-slate-200 p-6 ${spanClass}`}>
                <span className="font-mono text-xs font-medium text-[#2563EB]">{item.code}</span>
                <h3 className="mt-2 font-display text-lg font-semibold text-[#0B1220]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.mechanism}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-bold text-[#0B1220]">
                Four roles enforced on the backend
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Permissions are validated through JWT bearer tokens and server middleware on every API
                request, ensuring separation of duties between project submitters and independent
                auditors.
              </p>
              <div className="mt-6 rounded-[4px] border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1220]">
                  <Lock className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                  <span>Integrity Guarantee</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Official and auditor accounts remain in a pending queue until reviewed and activated
                  by a system administrator.
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 divide-y divide-slate-200 border border-slate-200 rounded-[4px]">
              {ROLE_SPECIFICATIONS.map((spec) => (
                <div key={spec.role} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#0B1220]">{spec.role}</h3>
                    <span className="font-mono text-xs text-slate-600 border border-slate-200 bg-slate-50 px-2.5 py-0.5 rounded-[3px]">
                      {spec.gate}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{spec.summary}</p>
                  <p className="mt-3 flex items-start gap-2 text-xs text-slate-700">
                    <ShieldAlert className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{spec.constraint}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Phase 1 Foundation Ready</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0B1220]">
              Access your portal or register for role verification
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/register"
              className="rounded-[4px] bg-[#0B1220] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B2A44] transition-colors"
            >
              Create Account
            </Link>
            <Link
              to="/login"
              className="rounded-[4px] border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1220] hover:bg-slate-50 transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
