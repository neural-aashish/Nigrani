import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BootLoadingBanner, ScrollReveal } from '../../components/common/MotionPrimitives';
import { DemoBadge, StatusBadge } from '../../components/common/StatusBadge';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/format';

const WORKFLOW_STEPS = [
  {
    id: 'register',
    code: '01',
    label: 'Project Intake',
    title: 'Permanent ID, Scope & Panchayat Coordinates',
    summary:
      'Department officials register public works with sanctioned budgets, contractor registration codes, expected deadlines, and exact latitude/longitude.',
    executionRule: 'Unique NGR ID + GeoJSON Point + Budget Ledger initialized atomically.',
    guardrail: 'Officials cannot delete registered projects or modify historical timelines.',
    diagram: 'intake',
  },
  {
    id: 'budget',
    code: '02',
    label: 'Budget Tranches',
    title: 'Sanctioned, Released & Expenditure Tracking',
    summary:
      'Every treasury release is appended as an immutable tranche while budget revisions require a written audit reason.',
    executionRule: 'Tracks utilization %, remaining balance, and expenditure-to-progress variance.',
    guardrail: 'Zero-safe calculations surface financial anomalies without premature accusation.',
    diagram: 'budget',
  },
  {
    id: 'evidence',
    code: '03',
    label: 'Geo-Evidence',
    title: 'Before, During & After Site Documentation',
    summary:
      'Chronological construction photographs capture browser GPS coordinates, upload timestamps, EXIF metadata, and SHA-256 checksums.',
    executionRule: 'Original evidence files remain append-only and permanently linked to Project ID.',
    guardrail: 'Missing metadata or coordinate drift flags the submission for auditor inspection.',
    diagram: 'evidence',
  },
  {
    id: 'ai',
    code: '04',
    label: 'AI Screening',
    title: 'Perceptual Hashing & Visual Difference Mapping',
    summary:
      'Python FastAPI services check SHA-256 and perceptual hashes across projects, compute SSIM visual diff maps, and screen EXIF consistency.',
    executionRule: 'OpenCV, Pillow, ImageHash, and Scikit-learn emit explainable warning signals.',
    guardrail: 'Uncertain classifications stay labeled Uncertain; similarity alone never implies guilt.',
    diagram: 'ai',
  },
  {
    id: 'risk',
    code: '05',
    label: 'Risk Intelligence',
    title: 'Configurable 0–100 Inspection Prioritization',
    summary:
      'Duplicate evidence, GPS distance, financial irregularity, progress mismatch, and deadline delays roll up into one deduplicated risk score.',
    executionRule: 'Recommends next field inspection priority with complete supporting evidence.',
    guardrail: 'Risk categories guide auditor triage rather than automating legal conclusions.',
    diagram: 'risk',
  },
  {
    id: 'audit',
    code: '06',
    label: 'Audit & Public',
    title: 'Independent Sign-Off & Citizen Discovery',
    summary:
      'Auditors verify completion before status changes to Completed, citizens track complaints publicly, and PDF/Excel audit reports export cleanly.',
    executionRule: 'Role-gated status transitions prevent self-approval or unilateral flag clearing.',
    guardrail: 'Public disclosure protects citizen privacy while keeping public rupee flows open.',
    diagram: 'audit',
  },
];

const ACCOUNTABILITY_GAPS = [
  {
    code: '01',
    title: 'False project completion claims',
    mechanism:
      'Completion requires verified before, during, and after evidence and auditor sign-off rather than unilateral status flips.',
  },
  {
    code: '02',
    title: 'Reuse of construction photographs',
    mechanism:
      'SHA-256 checksums and perceptual hashing compare site photos across projects and display side-by-side matches.',
  },
  {
    code: '03',
    title: 'Financial irregularities',
    mechanism:
      'Sanctioned, released, and spent funds are audited against physical construction milestones and invoice records.',
  },
  {
    code: '04',
    title: 'Geographical inconsistencies',
    mechanism:
      'Browser GPS and EXIF metadata are checked against registered project coordinates and never treated as sole proof.',
  },
  {
    code: '05',
    title: 'Lack of public transparency',
    mechanism:
      'Public Project Explorer lets citizens inspect budgets, timelines, and complaints without registration.',
  },
  {
    code: '06',
    title: 'Manual audit bottlenecks',
    mechanism:
      'Explainable 0–100 risk prioritization directs field auditors toward overdue or mismatched projects first.',
  },
  {
    code: '07',
    title: 'Delayed project execution',
    mechanism:
      'Deadline telemetry calculates overdue days dynamically against planned completion schedules.',
  },
];

const ROLE_SPECIFICATIONS = [
  {
    role: 'Government Official',
    gate: 'Admin Approval Required',
    summary:
      'Registers projects, records budgets and fund tranches, submits geo-tagged construction updates, and responds to citizen complaints.',
    constraint: 'Cannot mark own project Completed, delete submitted evidence, or clear audit flags.',
  },
  {
    role: 'Auditor',
    gate: 'Admin Approval Required',
    summary:
      'Reviews assigned projects, inspects AI duplicate/EXIF findings, verifies physical progress, logs inspections, and issues audit reports.',
    constraint: 'Makes independent verification decisions backed by chronological evidence.',
  },
  {
    role: 'Citizen',
    gate: 'Immediate Public & Portal Access',
    summary:
      'Browses public projects by village, Gram Panchayat, or district without registration, views public budgets, and tracks complaints.',
    constraint: 'Draft internal records remain hidden; reporter identity stays protected.',
  },
  {
    role: 'Administrator',
    gate: 'Provisioned Governance Role',
    summary:
      'Approves official and auditor accounts, assigns jurisdictions and project auditors, manages Panchayats, and inspects activity logs.',
    constraint: 'Every status change and assignment writes to an immutable ActivityLog.',
  },
];

function WorkflowSchematic({ diagram }) {
  return (
    <div className="h-full flex flex-col justify-between bg-gradient-to-br from-[#044E31] via-[#065F46] to-[#0A6847] text-white p-6">
      <div className="flex items-center justify-between font-mono text-xs text-emerald-100/80">
        <span>VERIFICATION BLUEPRINT</span>
        <span className="text-[#6EE7B7] uppercase">{diagram}</span>
      </div>

      <svg
        viewBox="0 0 420 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="my-5 w-full h-32"
      >
        <rect x="8" y="20" width="96" height="96" rx="4" fill="#033A24" stroke="#10B981" strokeOpacity="0.45" />
        <rect x="162" y="20" width="96" height="96" rx="4" fill="#033A24" stroke="#34D399" strokeWidth="1.5" />
        <rect x="316" y="20" width="96" height="96" rx="4" fill="#033A24" stroke="#10B981" strokeOpacity="0.45" />
        <path d="M104 68H162" stroke="#6EE7B7" strokeWidth="1.5" strokeDasharray="4 3" />
        <path d="M258 68H316" stroke="#6EE7B7" strokeWidth="1.5" strokeDasharray="4 3" />
        <rect x="24" y="40" width="64" height="8" rx="2" fill="#0A6847" />
        <rect x="24" y="58" width="46" height="8" rx="2" fill="#10B981" fillOpacity="0.5" />
        <rect x="24" y="76" width="54" height="8" rx="2" fill="#065F46" />
        <circle cx="210" cy="58" r="16" stroke="#6EE7B7" strokeWidth="2" />
        <path d="M203 58L208 63L218 53" stroke="#FFFFFF" strokeWidth="2.2" />
        <rect x="180" y="88" width="60" height="8" rx="2" fill="#10B981" />
        <rect x="332" y="40" width="64" height="10" rx="2" fill="#FFFFFF" fillOpacity="0.22" />
        <rect x="332" y="60" width="64" height="8" rx="2" fill="#0A6847" />
        <rect x="332" y="78" width="44" height="8" rx="2" fill="#10B981" fillOpacity="0.5" />
      </svg>

      <div className="flex items-center justify-between border-t border-emerald-700/70 pt-3 font-mono text-xs text-emerald-100/80">
        <span>Evidence-coupled state machine</span>
        <span className="text-[#6EE7B7]">Audit logged</span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      const res = await api.get('/health');
      return res.data?.data;
    },
    retry: 1,
    staleTime: 30000,
  });

  const projectsPreviewQuery = useQuery({
    queryKey: ['landing-projects-preview'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { page: 1, limit: 2, sortBy: 'newest' } });
      return res.data?.data;
    },
    retry: 1,
    staleTime: 30000,
  });

  const health = healthQuery.data;
  const preview = projectsPreviewQuery.data;
  const featuredProject = preview?.projects?.[0] || null;
  const activeStep = WORKFLOW_STEPS[activeStepIndex];
  const bootReady = !healthQuery.isLoading && !projectsPreviewQuery.isLoading;

  return (
    <div className="bg-[#FFFFFF]">
      <BootLoadingBanner ready={bootReady} />

      <section
        className="border-b border-emerald-900/10"
        style={{
          background:
            'linear-gradient(180deg, #044E31 0%, #0A6847 62%, #E3F3EA 88%, #FFFFFF 100%)',
        }}
      >
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.06]">
                <span className="reveal-line-wrap">
                  <span className="reveal-line">Public infrastructure verified</span>
                </span>
                <span className="reveal-line-wrap">
                  <span className="reveal-line reveal-line-delay-1">
                    by evidence, not status toggles.
                  </span>
                </span>
              </h1>

              <p className="animate-settle-delay mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-emerald-50/90">
                <strong className="font-semibold text-white">
                  Every Project. Every Rupee. Every Ground Reality.
                </strong>{' '}
                Nigrani AI connects project registration, Panchayat coordinates, site photographs,
                expenditure ledgers, and audit verification into one accountable platform.
              </p>

              <div className="animate-settle-delay mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-2 rounded-[4px] bg-white px-5 py-3 text-sm font-semibold text-[#044E31] hover:bg-emerald-50 transition-colors"
                >
                  <span>Explore Public Projects</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                {isAuthenticated && user ? (
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    className="inline-flex items-center rounded-[4px] border border-emerald-300/60 bg-[#065F46] px-5 py-3 text-sm font-semibold text-white hover:bg-[#044E31] transition-colors"
                  >
                    Open {user.role} workspace
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex items-center rounded-[4px] border border-emerald-300/60 bg-[#065F46]/90 px-5 py-3 text-sm font-semibold text-white hover:bg-[#044E31] transition-colors"
                    >
                      Sign In to Portal
                    </Link>
                    <Link
                      to="/register"
                      className="inline-flex items-center rounded-[4px] px-4 py-3 text-sm font-medium text-emerald-50 hover:text-white transition-colors"
                    >
                      Register Account
                    </Link>
                  </>
                )}
              </div>

              <div className="animate-settle-delay mt-9 grid grid-cols-2 sm:grid-cols-4 border border-emerald-900/15 bg-white/95 rounded-[4px] divide-y sm:divide-y-0 sm:divide-x divide-emerald-900/10 shadow-sm">
                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase text-slate-500">Public Projects</p>
                  {projectsPreviewQuery.isLoading ? (
                    <div className="mt-2 h-7 w-14 rounded-[2px] skeleton-sweep" />
                  ) : (
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#044E31]">
                      {preview?.summary?.totalProjects ?? 0}
                    </p>
                  )}
                </div>

                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase text-slate-500">Sanctioned Funds</p>
                  {projectsPreviewQuery.isLoading ? (
                    <div className="mt-2 h-7 w-24 rounded-[2px] skeleton-sweep" />
                  ) : (
                    <p className="mt-1 font-display text-xl sm:text-2xl font-bold tabular-nums text-[#059669]">
                      {formatINR(preview?.summary?.totalSanctioned ?? 0)}
                    </p>
                  )}
                </div>

                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase text-slate-500">MongoDB Store</p>
                  <div className="mt-2">
                    <StatusBadge
                      status={
                        health?.database?.status || (healthQuery.isError ? 'disconnected' : 'pending')
                      }
                    />
                  </div>
                </div>

                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase text-slate-500">AI Service</p>
                  <div className="mt-2">
                    <StatusBadge status={health?.aiService?.status || 'unreachable'} />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="border border-emerald-900/15 bg-white rounded-[4px] overflow-hidden shadow-sm">
                <div className="border-b border-emerald-900/10 bg-gradient-to-r from-[#044E31] to-[#0A6847] px-5 py-3.5 flex items-center justify-between text-white">
                  <span className="font-mono text-xs text-emerald-100">LIVE REGISTRY SNAPSHOT</span>
                  <span className="font-mono text-xs text-[#6EE7B7]">
                    {health?.phase || 'Phase 2 — Project Management'}
                  </span>
                </div>

                {projectsPreviewQuery.isLoading ? (
                  <div className="p-5 space-y-4">
                    <div className="h-5 w-32 rounded-[2px] skeleton-sweep" />
                    <div className="h-8 w-full rounded-[2px] skeleton-sweep" />
                    <div className="h-24 w-full rounded-[2px] skeleton-sweep" />
                  </div>
                ) : featuredProject ? (
                  <div className="p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#059669]">
                        {featuredProject.projectId}
                      </span>
                      <div className="flex items-center gap-2">
                        {featuredProject.isDemoData ? <DemoBadge /> : null}
                        <StatusBadge status={featuredProject.status} />
                      </div>
                    </div>

                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F2419] leading-snug">
                        {featuredProject.name}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        {featuredProject.village}, {featuredProject.gramPanchayat} •{' '}
                        {featuredProject.district}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-b border-slate-200 py-3.5 text-xs">
                      <div>
                        <p className="font-mono text-slate-500">Sanctioned Budget</p>
                        <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F2419]">
                          {formatINR(featuredProject.sanctionedBudget)}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-slate-500">Reported Expenditure</p>
                        <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F2419]">
                          {formatINR(featuredProject.reportedExpenditure)} (
                          {featuredProject.metrics?.budgetUtilizationPct ?? 0}%)
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-slate-500">Physical Progress</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#16A34A]">
                          {featuredProject.physicalProgress}%
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-slate-500">Coordinates</p>
                        <p className="mt-1 font-mono text-xs text-slate-700">
                          {featuredProject.latitude?.toFixed(4)},{' '}
                          {featuredProject.longitude?.toFixed(4)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Express uptime {health?.uptimeSeconds ?? 0}s
                      </span>
                      <Link
                        to={`/projects/${featuredProject.projectId}`}
                        className="font-semibold text-[#059669] hover:text-[#044E31] transition-colors"
                      >
                        Inspect full record →
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 space-y-3 text-sm text-slate-700">
                    <p>No public projects recorded in MongoDB yet.</p>
                    <Link
                      to="/login"
                      className="inline-block font-semibold text-[#059669] hover:text-[#044E31]"
                    >
                      Sign in as Official to register the first project →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold text-[#0F2419] sm:text-3xl">
                Six stages from project registration to public audit sign-off
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Select a workflow stage to inspect its execution contract and governance guardrails.
              </p>
            </div>
            <Link
              to="/about"
              className="text-sm font-semibold text-[#059669] hover:text-[#044E31] shrink-0"
            >
              View technical architecture →
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="Accountability workflow steps"
            className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-slate-200 bg-white rounded-[4px] divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
          >
            {WORKFLOW_STEPS.map((step, idx) => {
              const selected = idx === activeStepIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveStepIndex(idx)}
                  className={`px-4 py-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#044E31] text-white'
                      : 'bg-white text-[#0F2419] hover:bg-emerald-50/50'
                  }`}
                >
                  <span
                    className={`block font-mono text-[11px] ${
                      selected ? 'text-[#6EE7B7]' : 'text-[#059669]'
                    }`}
                  >
                    {step.code}
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold">{step.label}</span>
                </button>
              );
            })}
          </div>

          <div
            key={activeStep.id}
            role="tabpanel"
            className="animate-shutter mt-4 grid gap-4 lg:grid-cols-12"
          >
            <div className="lg:col-span-6 border border-emerald-900/30 rounded-[4px] overflow-hidden">
              <WorkflowSchematic diagram={activeStep.diagram} />
            </div>

            <div className="lg:col-span-3 border border-slate-200 bg-white p-6 rounded-[4px] flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs text-[#059669]">
                  STAGE {activeStep.code} CONTRACT
                </span>
                <h3 className="mt-2 font-display text-lg font-bold text-[#0F2419]">
                  {activeStep.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{activeStep.summary}</p>
              </div>
              <p className="mt-4 border-t border-slate-100 pt-3 font-mono text-xs text-slate-700">
                {activeStep.executionRule}
              </p>
            </div>

            <div className="lg:col-span-3 border border-emerald-900/15 bg-gradient-to-b from-[#EEF8F2] to-[#FFFFFF] p-6 rounded-[4px] flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs text-[#B45309]">GOVERNANCE GUARDRAIL</span>
                <p className="mt-3 text-sm font-medium leading-relaxed text-[#0F2419]">
                  {activeStep.guardrail}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs text-slate-700">
                <Lock className="h-4 w-4 text-[#059669] shrink-0" aria-hidden="true" />
                <span>Server-enforced RBAC &amp; audit trail</span>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <section className="border-t border-slate-200 bg-gradient-to-b from-[#F4FAF6] to-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold text-[#0F2419] sm:text-3xl">
                Seven accountability gaps this platform closes
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Asymmetric operational controls linking site proof, coordinates, and expenditure.
              </p>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-6 lg:row-span-2 border border-emerald-900/40 bg-gradient-to-br from-[#044E31] to-[#0A6847] text-white p-7 rounded-[4px] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-medium text-[#6EE7B7]">
                    {ACCOUNTABILITY_GAPS[0].code} • PRIMARY MANDATE
                  </span>
                  <h3 className="mt-3 font-display text-2xl font-bold text-white">
                    {ACCOUNTABILITY_GAPS[0].title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-emerald-50/90">
                    {ACCOUNTABILITY_GAPS[0].mechanism}
                  </p>
                </div>

                <div className="mt-8 border-t border-emerald-700/70 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                  <div className="border border-emerald-700/80 bg-[#033A24]/80 p-3 rounded-[3px]">
                    <span className="text-emerald-200/80">BEFORE</span>
                    <p className="mt-1 text-white font-medium">Baseline site</p>
                  </div>
                  <div className="border border-emerald-700/80 bg-[#033A24]/80 p-3 rounded-[3px]">
                    <span className="text-emerald-200/80">DURING</span>
                    <p className="mt-1 text-white font-medium">Work in progress</p>
                  </div>
                  <div className="border border-emerald-400/60 bg-[#033A24] p-3 rounded-[3px]">
                    <span className="text-[#6EE7B7]">AUDIT</span>
                    <p className="mt-1 text-white font-medium">Verified completion</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-3 border border-emerald-900/10 bg-gradient-to-b from-[#EEF8F2] to-[#FFFFFF] p-5 rounded-[4px]">
                <span className="font-mono text-xs text-[#059669]">
                  {ACCOUNTABILITY_GAPS[1].code}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-[#0F2419]">
                  {ACCOUNTABILITY_GAPS[1].title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {ACCOUNTABILITY_GAPS[1].mechanism}
                </p>
              </div>

              <div className="lg:col-span-3 border border-slate-200 bg-white p-5 rounded-[4px]">
                <span className="font-mono text-xs text-[#059669]">
                  {ACCOUNTABILITY_GAPS[2].code}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-[#0F2419]">
                  {ACCOUNTABILITY_GAPS[2].title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {ACCOUNTABILITY_GAPS[2].mechanism}
                </p>
              </div>

              <div className="lg:col-span-6 border border-slate-200 bg-white p-5 rounded-[4px] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs text-[#059669]">
                    {ACCOUNTABILITY_GAPS[3].code}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#0F2419]">
                    {ACCOUNTABILITY_GAPS[3].title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {ACCOUNTABILITY_GAPS[3].mechanism}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-4 border border-emerald-900/10 bg-gradient-to-b from-[#EEF8F2] to-[#FFFFFF] p-5 rounded-[4px]">
                <span className="font-mono text-xs text-[#059669]">
                  {ACCOUNTABILITY_GAPS[4].code}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-[#0F2419]">
                  {ACCOUNTABILITY_GAPS[4].title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {ACCOUNTABILITY_GAPS[4].mechanism}
                </p>
              </div>

              <div className="lg:col-span-4 border border-slate-200 bg-white p-5 rounded-[4px]">
                <span className="font-mono text-xs text-[#059669]">
                  {ACCOUNTABILITY_GAPS[5].code}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-[#0F2419]">
                  {ACCOUNTABILITY_GAPS[5].title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {ACCOUNTABILITY_GAPS[5].mechanism}
                </p>
              </div>

              <div className="lg:col-span-4 border border-emerald-900/10 bg-gradient-to-b from-[#EEF8F2] to-[#FFFFFF] p-5 rounded-[4px]">
                <span className="font-mono text-xs text-[#059669]">
                  {ACCOUNTABILITY_GAPS[6].code}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-[#0F2419]">
                  {ACCOUNTABILITY_GAPS[6].title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {ACCOUNTABILITY_GAPS[6].mechanism}
                </p>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold text-[#0F2419]">
                Four roles with strict separation of duties
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Every mutation is verified by JWT authentication and role middleware on the server.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {ROLE_SPECIFICATIONS.map((spec) => (
                <div
                  key={spec.role}
                  className="border border-slate-200 bg-gradient-to-b from-[#F8FCFA] to-[#FFFFFF] p-6 rounded-[4px] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F2419]">
                        {spec.role}
                      </h3>
                      <span className="font-mono text-xs text-[#044E31] border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 rounded-[3px]">
                        {spec.gate}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{spec.summary}</p>
                  </div>
                  <p className="mt-4 border-t border-slate-200/70 pt-3 flex items-start gap-2 text-xs text-slate-700">
                    <ShieldAlert
                      className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{spec.constraint}</span>
                  </p>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="border border-emerald-900/40 bg-gradient-to-r from-[#044E31] via-[#0A6847] to-[#059669] text-white p-8 sm:p-10 rounded-[4px] flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#A7F3D0]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>PUBLIC TRANSPARENCY PORTAL OPEN</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-white">
                Inspect registered Rajasthan projects or access your role portal
              </h2>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/projects"
                className="rounded-[4px] bg-white px-5 py-2.5 text-sm font-semibold text-[#044E31] hover:bg-emerald-50 transition-colors"
              >
                Public Projects
              </Link>
              <Link
                to="/register"
                className="rounded-[4px] border border-emerald-300/60 bg-[#044E31]/60 px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#044E31] transition-colors"
              >
                Register Account
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
