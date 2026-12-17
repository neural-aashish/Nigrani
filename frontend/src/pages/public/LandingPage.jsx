import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, KeyRound, Lock, MapPin, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiveStageWorkflowBanner } from '../../components/common/FiveStageWorkflowBanner';
import { ParallaxFrame, ScrollReveal } from '../../components/common/MotionPrimitives';
import { DemoBadge, StatusBadge } from '../../components/common/StatusBadge';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/format';

const VERIFICATION_STAGES = [
  {
    id: 'satellite',
    code: '01',
    label: 'Satellite Baseline',
    title: 'Before & After Orthophoto Comparison',
    summary:
      'High-resolution aerial passes establish pre-construction land baseline and verify structural completion inside sanctioned Panchayat polygons.',
    rule: '0.5 m nadir orthophoto overlay paired with registered GeoJSON coordinates.',
    guardrail: 'Simulated satellite imagery is clearly labeled in demonstration datasets.',
    kind: 'split',
    beforeImg: '/evidence/sat-school-before.jpg',
    beforeW: 1152,
    beforeH: 864,
    afterImg: '/evidence/sat-school-block.jpg',
    afterW: 1152,
    afterH: 864,
    tag: 'Mandore School Wing · NGR-RJ-2026-0004',
  },
  {
    id: 'geotag',
    code: '02',
    label: 'Geo-Tagged Capture',
    title: 'EXIF Coordinates, Timestamp & SHA-256 Digest',
    summary:
      'Field engineers submit chronological site photographs linked with browser GPS, device EXIF metadata, compass bearing, and cryptographic file hashes.',
    rule: 'Haversine distance computes GPS drift against the approved project centroid.',
    guardrail: 'Evidence uploads are append-only; officials cannot delete submitted records.',
    kind: 'photo',
    img: '/evidence/field-road-paving.jpg',
    w: 1152,
    h: 864,
    coords: '26.8321° N, 76.0482° E · Drift 3.9 m',
    tag: 'Bassi Link Road · SHA-256 Verified',
  },
  {
    id: 'budget',
    code: '03',
    label: 'Budget & Tranches',
    title: 'Sanctioned, Released & Expenditure Ledger',
    summary:
      'Every treasury installment appends as an immutable tranche while budget revisions require written justification linked to certified work bills.',
    rule: 'Tracks release %, utilization %, and expenditure-to-physical-progress variance.',
    guardrail: 'High spend against low physical completion triggers a variance notice for auditors.',
    kind: 'ledger',
    tag: 'Danta Ramgarh Tank · Variance Alert',
  },
  {
    id: 'ai',
    code: '04',
    label: 'AI Anomaly Check',
    title: 'Perceptual Hashing & Visual Discrepancy Triage',
    summary:
      'Python FastAPI services screen SHA-256 and perceptual image hashes across projects, compute visual difference scores, and highlight coordinate drift.',
    rule: 'OpenCV, Pillow, ImageHash, and Scikit-learn emit explainable audit warnings.',
    guardrail: 'Automated screening prioritizes field inspection rather than replacing human auditors.',
    kind: 'pair',
    leftImg: '/evidence/sat-tank-incomplete.jpg',
    leftW: 1024,
    leftH: 1024,
    rightImg: '/evidence/field-tank-staging.jpg',
    rightW: 1152,
    rightH: 864,
    tag: 'NGR-RJ-2026-0003 · 82.8% Spend vs 38% Progress',
  },
  {
    id: 'audit',
    code: '05',
    label: 'Auditor Sign-Off',
    title: 'Independent Verification & Citizen Visibility',
    summary:
      'Field auditors verify before, during, and after proof before closing a project, while citizens inspect public records and satellite evidence openly.',
    rule: 'Role-gated status machine prevents officials from marking their own projects Completed.',
    guardrail: 'Every approval, review note, and status shift is permanently logged.',
    kind: 'pair',
    leftImg: '/evidence/sat-reservoir.jpg',
    leftW: 1024,
    leftH: 1024,
    rightImg: '/evidence/field-reservoir-pond.jpg',
    rightW: 1152,
    rightH: 864,
    tag: 'Chaksu Reservoir · Auditor Verified',
  },
];

const ACCOUNTABILITY_BLOCKS = [
  {
    code: '02',
    title: 'Photo reuse prevention',
    detail:
      'SHA-256 digests and perceptual image hashing compare submitted site photos across Panchayats so recycled imagery surfaces side by side.',
  },
  {
    code: '03',
    title: 'Financial-physical alignment',
    detail:
      'Sanctioned allocations, released tranches, and reported expenditure sit next to verified physical milestones and overdue day counters.',
  },
  {
    code: '04',
    title: 'Geofence coordinate checks',
    detail:
      'Browser GPS and EXIF latitude/longitude are compared against registered project boundaries with clear meter-level drift reporting.',
  },
  {
    code: '05',
    title: 'Open citizen discovery',
    detail:
      'Citizens browse projects by Gram Panchayat, inspect budgets, and review satellite and geo-tagged imagery without hidden internal drafts.',
  },
];

const ROLE_SPECIFICATIONS = [
  {
    role: 'Citizen',
    gate: 'Instant OTP or Judge ID',
    summary:
      'Explores registered public works by Panchayat, reviews sanctioned budgets, and inspects satellite passes alongside geo-tagged site photographs.',
    constraint: 'Internal draft projects remain private; citizen identity stays protected.',
  },
  {
    role: 'Auditor',
    gate: 'Admin Approved / Judge ID',
    summary:
      'Verifies or flags satellite and geo-tagged evidence, inspects expenditure variance alerts, logs field findings, and authorizes project completion.',
    constraint: 'Makes independent verification decisions backed by chronological records.',
  },
  {
    role: 'Government Official',
    gate: 'Admin Approved / Judge ID',
    summary:
      'Registers public works with coordinates, records treasury tranches, updates physical execution progress, and documents contractor details.',
    constraint: 'Cannot mark own project Completed, delete evidence, or clear audit flags.',
  },
  {
    role: 'Administrator & Author',
    gate: 'Provisioned / Author ID',
    summary:
      'Approves official and auditor accounts, assigns project auditors, inspects immutable ActivityLogs, and mints temporary Judge IDs for demos.',
    constraint: 'Every role grant, suspension, and assignment appends to the audit trail.',
  },
];

function StageVisualStage({ stage }) {
  const [showAfter, setShowAfter] = useState(true);

  if (stage.kind === 'split') {
    const activeSrc = showAfter ? stage.afterImg : stage.beforeImg;
    const activeW = showAfter ? stage.afterW : stage.beforeW;
    const activeH = showAfter ? stage.afterH : stage.beforeH;
    return (
      <div className="relative h-full min-h-[320px] bg-[#033624] flex flex-col justify-between overflow-hidden">
        <div className="relative flex-1 overflow-hidden">
          <img
            src={activeSrc}
            width={activeW}
            height={activeH}
            alt={showAfter ? 'After construction satellite view' : 'Before construction satellite view'}
            className="h-full w-full object-cover media-hover-zoom"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#033624]/90 to-transparent pointer-events-none" />
          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-white bg-[#033624]/90 border border-emerald-700 px-2.5 py-1 rounded-[3px]">
              {stage.tag}
            </span>
            <div className="inline-flex border border-emerald-700 bg-[#033624]/95 rounded-[3px] p-0.5">
              <button
                type="button"
                onClick={() => setShowAfter(false)}
                className={`px-2.5 py-1 font-mono text-xs rounded-[2px] cursor-pointer transition-colors ${
                  !showAfter ? 'bg-white text-[#033624] font-semibold' : 'text-emerald-100'
                }`}
              >
                Before
              </button>
              <button
                type="button"
                onClick={() => setShowAfter(true)}
                className={`px-2.5 py-1 font-mono text-xs rounded-[2px] cursor-pointer transition-colors ${
                  showAfter ? 'bg-white text-[#033624] font-semibold' : 'text-emerald-100'
                }`}
              >
                After Pass
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stage.kind === 'photo') {
    return (
      <div className="relative h-full min-h-[320px] bg-[#033624] overflow-hidden">
        <img
          src={stage.img}
          width={stage.w}
          height={stage.h}
          alt="Geo-tagged concrete village link road inspection"
          className="h-full w-full object-cover media-hover-zoom"
        />
        <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white bg-[#033624]/90 border border-emerald-700 px-2.5 py-1 rounded-[3px]">
            <MapPin className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            {stage.coords}
          </span>
          <span className="font-mono text-xs text-[#A7F3D0] bg-[#033624]/90 border border-emerald-700 px-2.5 py-1 rounded-[3px]">
            {stage.tag}
          </span>
        </div>
      </div>
    );
  }

  if (stage.kind === 'ledger') {
    return (
      <div className="h-full min-h-[320px] bg-[#033624] text-white p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
          <span className="font-mono text-xs text-[#A7F3D0]">{stage.tag}</span>
          <span className="font-mono text-xs border border-amber-400/50 bg-amber-500/15 text-amber-200 px-2 py-0.5 rounded-[3px]">
            Variance +44.8 pts
          </span>
        </div>

        <div className="my-5 space-y-4">
          <div>
            <div className="flex justify-between text-xs font-mono text-emerald-100/90 mb-1.5">
              <span>Funds Utilized (₹26.50 L / ₹32.00 L)</span>
              <span className="text-white font-semibold">82.8%</span>
            </div>
            <div className="h-2.5 w-full bg-[#064E3B] rounded-[2px] overflow-hidden">
              <div className="h-full bg-amber-400 w-[82.8%]" />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono text-emerald-100/90 mb-1.5">
              <span>Verified Physical Progress</span>
              <span className="text-[#34D399] font-semibold">38.0%</span>
            </div>
            <div className="h-2.5 w-full bg-[#064E3B] rounded-[2px] overflow-hidden">
              <div className="h-full bg-[#10B981] w-[38%]" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 border-t border-emerald-800 pt-4 font-mono text-xs">
          <div className="bg-[#064E3B] p-2.5 rounded-[3px]">
            <span className="text-emerald-200/80 block">Tranche #1</span>
            <span className="text-white font-semibold">₹18.00 L</span>
          </div>
          <div className="bg-[#064E3B] p-2.5 rounded-[3px]">
            <span className="text-emerald-200/80 block">Tranche #2</span>
            <span className="text-white font-semibold">₹10.00 L</span>
          </div>
          <div className="bg-[#064E3B] p-2.5 rounded-[3px]">
            <span className="text-amber-200 block">Status</span>
            <span className="text-white font-semibold">Flagged</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-[320px] bg-[#033624] grid grid-cols-2 gap-0.5 relative overflow-hidden">
      <div className="relative overflow-hidden">
        <img
          src={stage.leftImg}
          width={stage.leftW}
          height={stage.leftH}
          alt="Satellite orthophoto verification plate"
          className="h-full w-full object-cover media-hover-zoom"
        />
      </div>
      <div className="relative overflow-hidden">
        <img
          src={stage.rightImg}
          width={stage.rightW}
          height={stage.rightH}
          alt="Ground-level geo-tagged inspection photograph"
          className="h-full w-full object-cover media-hover-zoom"
        />
      </div>
      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
        <span className="font-mono text-xs text-white bg-[#033624]/92 border border-emerald-700 px-2.5 py-1 rounded-[3px]">
          {stage.tag}
        </span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const { tx, isHi } = useLanguage();
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [heroBaseline, setHeroBaseline] = useState(false);

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      const res = await api.get('/health');
      return res.data?.data;
    },
    retry: false,
    staleTime: 30000,
  });

  const projectsPreviewQuery = useQuery({
    queryKey: ['landing-projects-preview'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { page: 1, limit: 15, sortBy: 'newest' } });
      return res.data?.data;
    },
    retry: false,
    staleTime: 30000,
  });

  const health = healthQuery.data;
  const preview = projectsPreviewQuery.data;
  const featuredProject =
    preview?.projects?.find((p) => p.projectId === 'NGR-RJ-2026-0001') ||
    preview?.projects?.[0] ||
    null;
  const activeStage = VERIFICATION_STAGES[activeStageIndex];

  return (
    <div className="bg-white text-[#092218]">
      {/* HERO: Deep Emerald Authority + Pure White Inspection Sheet */}
      <section className="border-b border-[#DCE7E0] bg-[#033624] text-white">
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-16 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <h1
                className={`font-display text-3xl font-bold tracking-tight text-white sm:text-5xl ${
                  isHi ? 'leading-[1.35]' : 'leading-[1.12]'
                }`}
              >
                <span className="reveal-line-wrap">
                  <span className="reveal-line">
                    {tx('Public works verified', 'सार्वजनिक निर्माण कार्यों का')}
                  </span>
                </span>
                <span className="reveal-line-wrap">
                  <span className="reveal-line reveal-line-delay-1">
                    {tx('by satellite & field proof.', 'सैटेलाइट व AI फ़ोटो सत्यापन।')}
                  </span>
                </span>
              </h1>

              <p className="animate-settle-delay mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-emerald-100/90">
                <strong className="font-semibold text-white">
                  {tx(
                    'Every Project. Every Rupee. Every Ground Reality.',
                    'हर परियोजना। हर रुपया। हर ज़मीनी हकीकत।'
                  )}
                </strong>{' '}
                {tx(
                  'Nigrani links Panchayat GIS coordinates, satellite orthophotos, AI duplicate-checked photographs, and treasury tranches in one auditable public ledger.',
                  'निगरानी ग्राम पंचायत के GIS मानचित्र, सैटेलाइट चित्र, AI डुप्लीकेट फ़ोटो जांच और बजट किस्तों को एक पारदर्शी लेज़र में जोड़ता है।'
                )}
              </p>

              <div className="animate-settle-delay mt-7 flex flex-wrap items-center gap-2.5">
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-2 rounded-[4px] bg-white px-4 py-2.5 text-sm font-semibold text-[#033624] hover:bg-emerald-50 transition-colors active:scale-[0.985]"
                >
                  <span>{tx('Explore GIS & Projects', 'GIS मानचित्र व परियोजनाएं')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                {isAuthenticated && user ? (
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    className="inline-flex items-center rounded-[4px] border border-emerald-400/60 bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors active:scale-[0.985]"
                  >
                    {tx(`Open ${user.role} workspace`, 'कार्यक्षेत्र खोलें')}
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-[4px] border border-emerald-400/60 bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors active:scale-[0.985]"
                  >
                    <KeyRound className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                    <span>{tx('Sign In / Judge ID', 'लॉगिन / जज आईडी')}</span>
                  </Link>
                )}
              </div>

              <div className="animate-settle-delay mt-9 grid grid-cols-1 sm:grid-cols-2 border border-emerald-800 bg-[#04412B] rounded-[4px] divide-y sm:divide-y-0 sm:divide-x divide-emerald-800">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-emerald-200/80">Registered Works</p>
                    {projectsPreviewQuery.isLoading ? (
                      <div className="mt-1.5 h-6 w-20 rounded-[2px] skeleton-sweep" />
                    ) : (
                      <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                        {preview?.summary?.totalProjects ?? 0} projects
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs text-emerald-200/80">Sanctioned</p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#34D399]">
                      {formatINR(preview?.summary?.totalSanctioned ?? 0)}
                    </p>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-emerald-200/80">Data Store</p>
                    <div className="mt-1.5">
                      <StatusBadge
                        status={
                          health?.database?.status ||
                          (healthQuery.isError ? 'disconnected' : 'pending')
                        }
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs text-emerald-200/80">AI Service</p>
                    <div className="mt-1.5">
                      <StatusBadge
                        status={
                          health?.aiService?.status ||
                          (healthQuery.isError ? 'unreachable' : 'pending')
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>

              {(healthQuery.isError || projectsPreviewQuery.isError) &&
              !healthQuery.isFetching &&
              !projectsPreviewQuery.isFetching ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-red-400/40 bg-red-950/50 px-3.5 py-2 text-xs text-red-100">
                  <span>
                    Backend API is currently unavailable or restarting.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      healthQuery.refetch();
                      projectsPreviewQuery.refetch();
                    }}
                    className="rounded-[3px] border border-red-300/50 bg-red-900/50 px-2.5 py-1 font-semibold text-white hover:bg-red-800/70 transition-colors cursor-pointer"
                  >
                    Retry Connection
                  </button>
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-6">
              <div className="border border-emerald-800 bg-white text-[#092218] rounded-[4px] overflow-hidden">
                <div className="relative aspect-[16/10] bg-[#064E3B] overflow-hidden">
                  <img
                    src={heroBaseline ? '/evidence/sat-road-before.jpg' : '/evidence/sat-road-after.jpg'}
                    width={heroBaseline ? 1152 : 1024}
                    height={heroBaseline ? 864 : 1024}
                    fetchPriority="high"
                    alt={
                      heroBaseline
                        ? 'Baseline satellite view of rural road corridor prior to paving'
                        : 'Current satellite orthophoto of paved cement-concrete rural link road'
                    }
                    className="h-full w-full object-cover hero-media-settle"
                  />

                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <polygon
                      points="12,86 28,86 88,14 74,14"
                      fill="#10B981"
                      fillOpacity="0.14"
                      stroke="#6EE7B7"
                      strokeWidth="0.6"
                      strokeDasharray="2 1.5"
                    />
                    <circle cx="54" cy="48" r="2.2" fill="#FFFFFF" stroke="#033624" strokeWidth="0.8" />
                  </svg>

                  <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs bg-[#033624]/90 text-white border border-emerald-700 px-2.5 py-1 rounded-[3px]">
                      {featuredProject
                        ? `${featuredProject.latitude?.toFixed(4)}° N, ${featuredProject.longitude?.toFixed(4)}° E`
                        : '26.8321° N, 76.0482° E'}
                    </span>

                    <div className="inline-flex border border-emerald-700 bg-[#033624]/95 rounded-[3px] p-0.5">
                      <button
                        type="button"
                        onClick={() => setHeroBaseline(true)}
                        className={`px-2.5 py-1 font-mono text-xs rounded-[2px] cursor-pointer transition-colors ${
                          heroBaseline ? 'bg-white text-[#033624] font-semibold' : 'text-emerald-100'
                        }`}
                      >
                        Baseline
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroBaseline(false)}
                        className={`px-2.5 py-1 font-mono text-xs rounded-[2px] cursor-pointer transition-colors ${
                          !heroBaseline ? 'bg-white text-[#033624] font-semibold' : 'text-emerald-100'
                        }`}
                      >
                        Current Pass
                      </button>
                    </div>
                  </div>
                </div>

                {projectsPreviewQuery.isLoading ? (
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-36 rounded-[2px] skeleton-sweep" />
                    <div className="h-6 w-full rounded-[2px] skeleton-sweep" />
                  </div>
                ) : featuredProject ? (
                  <div className="p-5 space-y-3 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#047857]">
                        {featuredProject.projectId}
                      </span>
                      <div className="flex items-center gap-2">
                        {featuredProject.isDemoData ? <DemoBadge /> : null}
                        <StatusBadge status={featuredProject.status} />
                      </div>
                    </div>

                    <div>
                      <h2 className="font-display text-lg font-bold text-[#092218] leading-snug">
                        {featuredProject.name}
                      </h2>
                      <p className="mt-1 text-xs text-[#435A4F]">
                        {featuredProject.village}, {featuredProject.gramPanchayat} ·{' '}
                        {featuredProject.district}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE7E0] pt-3 text-xs">
                      <div className="flex items-center gap-5 font-mono">
                        <span>
                          Sanctioned:{' '}
                          <strong className="text-[#092218]">
                            {formatINR(featuredProject.sanctionedBudget)}
                          </strong>
                        </span>
                        <span>
                          Progress:{' '}
                          <strong className="text-[#047857]">
                            {featuredProject.physicalProgress}%
                          </strong>
                        </span>
                      </div>
                      <Link
                        to={`/projects/${featuredProject.projectId}`}
                        className="font-semibold text-[#047857] hover:text-[#033624] transition-colors"
                      >
                        Inspect full record →
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 flex items-center justify-between text-sm text-[#435A4F]">
                    <span>Seed demonstration records or sign in to register works.</span>
                    <Link to="/login" className="font-semibold text-[#047857]">
                      Sign in →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PITCH SECTION: 5 Interconnected Stages */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <FiveStageWorkflowBanner mode="pitch" />
      </section>

      {/* SECTION 2: StageShow Interactive Verification Showcase */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold text-[#092218] sm:text-3xl">
              {tx(
                'Five verification stages linking imagery, coordinates, and funds',
                'सैटेलाइट चित्र, AI फ़ोटो जांच, निर्देशांक और बजट के पाँच सत्यापन चरण'
              )}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#435A4F]">
              {tx(
                'Switch stages to inspect the live visual evidence contract, AI duplicate check, and governance guardrails.',
                'प्रत्येक चरण का लाइव साक्ष्य अनुबंध, AI डुप्लीकेट जांच और शासन सुरक्षा देखने के लिए टैब बदलें।'
              )}
            </p>
          </div>
          <Link
            to="/projects"
            className="text-sm font-semibold text-[#047857] hover:text-[#033624] shrink-0"
          >
            {tx('Explore live public registry →', 'लाइव सार्वजनिक रजिस्ट्री देखें →')}
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Accountability workflow stages"
          className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-[#DCE7E0] bg-white rounded-[4px] divide-y sm:divide-y-0 sm:divide-x divide-[#DCE7E0]"
        >
          {VERIFICATION_STAGES.map((stage, idx) => {
            const selected = idx === activeStageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveStageIndex(idx)}
                className={`px-4 py-3.5 text-left transition-colors duration-150 cursor-pointer ${
                  selected
                    ? 'bg-[#033624] text-white'
                    : 'bg-white text-[#092218] hover:bg-[#F2F8F5]'
                }`}
              >
                <span
                  className={`block font-mono text-xs ${
                    selected ? 'text-[#6EE7B7]' : 'text-[#047857]'
                  }`}
                >
                  {stage.code}
                </span>
                <span className="mt-0.5 block text-sm font-semibold">{stage.label}</span>
              </button>
            );
          })}
        </div>

        <div
          key={activeStage.id}
          role="tabpanel"
          className="animate-shutter mt-4 grid gap-4 lg:grid-cols-12"
        >
          <div className="lg:col-span-7 border border-[#DCE7E0] rounded-[4px] overflow-hidden group">
            <StageVisualStage stage={activeStage} />
          </div>

          <div className="lg:col-span-5 grid gap-4">
            <div className="border border-[#DCE7E0] bg-white p-6 rounded-[4px] flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs font-medium text-[#047857]">
                  Stage {activeStage.code} · {activeStage.label}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-[#092218]">
                  {activeStage.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#435A4F]">
                  {activeStage.summary}
                </p>
              </div>
              <p className="mt-4 border-t border-[#DCE7E0] pt-3 font-mono text-xs text-[#092218]">
                {activeStage.rule}
              </p>
            </div>

            <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-5 rounded-[4px] flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-xs font-semibold text-[#064E3B]">
                  Governance Guardrail
                </span>
                <p className="mt-1.5 text-sm leading-relaxed text-[#092218]">
                  {activeStage.guardrail}
                </p>
              </div>
              <Lock className="h-4 w-4 text-[#047857] shrink-0 mt-1" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: StageShow Asymmetric Accountability Bento with Clipped Parallax Frame */}
      <section className="border-t border-[#DCE7E0] bg-[#F7FAF8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold text-[#092218] sm:text-3xl">
                Accountability controls built against paper compliance
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#435A4F]">
                Asymmetric verification linking physical evidence, location checks, and public ledger access.
              </p>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-6 lg:row-span-2 border border-emerald-950 bg-[#033624] text-white rounded-[4px] overflow-hidden flex flex-col justify-between">
                <ParallaxFrame className="aspect-[16/9] bg-[#064E3B]">
                  <img
                    src="/evidence/field-school-wing.jpg"
                    width={1152}
                    height={864}
                    alt="Completed rural school science wing exterior verified during field inspection"
                    className="h-full w-full object-cover parallax-media-img"
                  />
                </ParallaxFrame>

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-xs text-[#6EE7B7]">
                      01 · Core Completion Rule
                    </span>
                    <h3 className="mt-2 font-display text-2xl font-bold text-white">
                      No project marks Completed without ground proof
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/85">
                      Status transitions are enforced on the server. Only independent auditors and
                      administrators can confirm 100% completion after reviewing chronological site
                      evidence and budget utilization.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-emerald-800 pt-4 font-mono text-xs">
                    <div className="bg-[#064E3B] p-3 rounded-[3px]">
                      <span className="text-emerald-200/80 block">Before</span>
                      <span className="text-white font-semibold">Baseline</span>
                    </div>
                    <div className="bg-[#064E3B] p-3 rounded-[3px]">
                      <span className="text-emerald-200/80 block">During</span>
                      <span className="text-white font-semibold">Geo-tagged</span>
                    </div>
                    <div className="bg-[#047857] p-3 rounded-[3px]">
                      <span className="text-[#A7F3D0] block">After</span>
                      <span className="text-white font-semibold">Auditor Sign-Off</span>
                    </div>
                  </div>
                </div>
              </div>

              {ACCOUNTABILITY_BLOCKS.map((item, idx) => (
                <div
                  key={item.code}
                  className={`lg:col-span-3 border p-5 rounded-[4px] flex flex-col justify-between ${
                    idx === 0 || idx === 3
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]'
                      : 'border-[#DCE7E0] bg-white'
                  }`}
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#047857]">
                      {item.code}
                    </span>
                    <h3 className="mt-2 font-display text-base font-bold text-[#092218]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#435A4F] leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 4: Role Separation & Showcase Access */}
      <section className="border-t border-[#DCE7E0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold text-[#092218]">
                Four distinct roles with server-enforced boundaries
              </h2>
              <p className="mt-2 text-sm text-[#435A4F] leading-relaxed">
                Every action is verified by JWT authentication, role middleware, and Resend OTP or
                authorized access IDs.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {ROLE_SPECIFICATIONS.map((spec) => (
                <div
                  key={spec.role}
                  className="border border-[#DCE7E0] bg-[#F7FAF8] p-6 rounded-[4px] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#092218]">{spec.role}</h3>
                      <span className="font-mono text-xs text-[#064E3B] border border-[#A7F3D0] bg-white px-2.5 py-0.5 rounded-[3px]">
                        {spec.gate}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#435A4F]">{spec.summary}</p>
                  </div>
                  <p className="mt-4 border-t border-[#DCE7E0] pt-3 flex items-start gap-2 text-xs text-[#092218]">
                    <ShieldAlert className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{spec.constraint}</span>
                  </p>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="border border-emerald-950 bg-[#033624] text-white p-8 sm:p-10 rounded-[4px] flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#A7F3D0]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Author ID &amp; Resend OTP Ready</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Test as Citizen, Auditor, Official, or mint new Judge IDs
            </h2>
            <p className="mt-1.5 text-sm text-emerald-100/80 max-w-2xl">
              Use <code className="font-mono text-[#6EE7B7]">AUTHOR-NIGRANI-01</code> on the sign-in
              screen to generate fake profiles for reviewers, or sign in via Resend email OTP.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="rounded-[4px] bg-white px-5 py-2.5 text-sm font-semibold text-[#033624] hover:bg-emerald-50 transition-colors active:scale-[0.985]"
            >
              Open Sign-In &amp; Judge IDs
            </Link>
            <Link
              to="/projects"
              className="rounded-[4px] border border-emerald-400/60 bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors"
            >
              Public Explorer
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
