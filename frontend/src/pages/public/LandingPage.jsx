import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  KeyRound,
  Lock,
  MapPin,
  Network,
  Play,
  ScanSearch,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiveStageWorkflowBanner } from '../../components/common/FiveStageWorkflowBanner';
import { ParallaxFrame, ScrollReveal } from '../../components/common/MotionPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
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
    guardrail: 'Baseline satellite imagery is cross-referenced against Panchayat GeoJSON extents.',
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
    label: 'AI & Graph Scan',
    title: 'Cross-Project Perceptual Hashing & NetworkX Clusters',
    summary:
      'Python FastAPI and NetworkX services match SHA-256/pHash duplicates, repeated invoice numbers, and GPS mismatches across all registered projects.',
    rule: 'OpenCV, ImageHash, NetworkX, and pypdf emit explainable cross-project audit alerts.',
    guardrail: 'Automated graph clusters prioritize field inspection rather than replacing auditors.',
    kind: 'pair',
    leftImg: '/evidence/sat-tank-incomplete.jpg',
    leftW: 1024,
    leftH: 1024,
    rightImg: '/evidence/field-tank-staging.jpg',
    rightW: 1152,
    rightH: 864,
    tag: 'NGR-RJ-2026-0003 ↔ 0014 · 82.8% Spend vs 38% Progress',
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
    title: 'Cross-project photo graph',
    detail:
      'SHA-256 digests and ImageHash pHash matching link reused photos across Panchayats with exact similarity scores.',
  },
  {
    code: '03',
    title: 'Financial-physical alignment',
    detail:
      'Sanctioned budgets, treasury tranches, and reported expenditure sit next to verified physical progress and invoice IDs.',
  },
  {
    code: '04',
    title: 'Geofence coordinate checks',
    detail:
      'Browser GPS and EXIF latitude/longitude compare against project centroids with meter-level drift reporting.',
  },
  {
    code: '05',
    title: 'Open citizen discovery',
    detail:
      'Citizens browse projects by Gram Panchayat, inspect budgets, and review satellite and geo-tagged imagery openly.',
  },
];

const ROLE_SPECIFICATIONS = [
  {
    role: 'Citizen',
    gate: 'Instant OTP or Role ID',
    summary:
      'Explores registered public works by Panchayat, reviews sanctioned budgets, and inspects satellite passes alongside geo-tagged site photographs.',
    constraint: 'Internal draft projects remain private; citizen identity stays protected.',
  },
  {
    role: 'Auditor',
    gate: 'Admin Approved / Role ID',
    summary:
      'Investigates Evidence Intelligence Graph clusters, verifies satellite and photo evidence, inspects repeated invoices, and authorizes completion.',
    constraint: 'Makes independent verification decisions backed by chronological records.',
  },
  {
    role: 'Government Official',
    gate: 'Admin Approved / Role ID',
    summary:
      'Registers public works with coordinates, records treasury tranches, uploads progress photos, and documents contractor details.',
    constraint: 'Cannot mark own project Completed, delete evidence, or clear audit flags.',
  },
  {
    role: 'Administrator',
    gate: 'Provisioned / Master ID',
    summary:
      'Approves official and auditor accounts, assigns project auditors, inspects immutable ActivityLogs, and issues scoped role access IDs.',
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
            <span className="font-mono text-xs text-white bg-[#033624]/90 border border-emerald-700 px-3 py-1 rounded-full">
              {stage.tag}
            </span>
            <div className="inline-flex border border-emerald-700 bg-[#033624]/95 rounded-full p-0.5">
              <button
                type="button"
                onClick={() => setShowAfter(false)}
                className={`px-3 py-1 font-mono text-xs rounded-full cursor-pointer transition-colors ${
                  !showAfter ? 'bg-white text-[#033624] font-semibold' : 'text-emerald-100'
                }`}
              >
                Before
              </button>
              <button
                type="button"
                onClick={() => setShowAfter(true)}
                className={`px-3 py-1 font-mono text-xs rounded-full cursor-pointer transition-colors ${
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
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white bg-[#033624]/90 border border-emerald-700 px-3 py-1 rounded-full">
            <MapPin className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            {stage.coords}
          </span>
          <span className="font-mono text-xs text-[#A7F3D0] bg-[#033624]/90 border border-emerald-700 px-3 py-1 rounded-full">
            {stage.tag}
          </span>
        </div>
      </div>
    );
  }

  if (stage.kind === 'ledger') {
    return (
      <div className="h-full min-h-[320px] surface-sidebar-emerald text-white p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
          <span className="font-mono text-xs text-[#A7F3D0]">{stage.tag}</span>
          <span className="font-mono text-xs border border-amber-400/50 bg-amber-500/15 text-amber-200 px-2.5 py-0.5 rounded-full">
            Variance +44.8 pts
          </span>
        </div>

        <div className="my-5 space-y-4">
          <div>
            <div className="flex justify-between text-xs font-mono text-emerald-100/90 mb-1.5">
              <span>Funds Utilized (₹26.50 L / ₹32.00 L)</span>
              <span>82.8%</span>
            </div>
            <div className="h-2.5 w-full bg-[#064E3B] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#A7F3D0] to-[#34D399] w-[83%]" />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono text-emerald-100/90 mb-1.5">
              <span>Verified Physical Progress</span>
              <span>38%</span>
            </div>
            <div className="h-2.5 w-full bg-[#064E3B] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#10B981] to-[#6EE7B7] w-[38%]" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
          <div className="border border-emerald-800 bg-[#064E3B] p-3 rounded-xl">
            <span className="text-emerald-200/75 block">Sanctioned</span>
            <span className="text-white font-semibold">₹32,00,000</span>
          </div>
          <div className="border border-emerald-800 bg-[#064E3B] p-3 rounded-xl">
            <span className="text-emerald-200/75 block">Released</span>
            <span className="text-white font-semibold">₹28,00,000</span>
          </div>
          <div className="border border-emerald-800 bg-[#064E3B] p-3 rounded-xl">
            <span className="text-emerald-200/75 block">Remaining</span>
            <span className="text-[#6EE7B7] font-semibold">₹5,50,000</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[320px] grid sm:grid-cols-2 bg-[#033624] gap-px">
      <div className="relative overflow-hidden bg-[#064E3B]">
        <img
          src={stage.leftImg}
          width={stage.leftW}
          height={stage.leftH}
          alt="Satellite pass orthophoto"
          className="h-full w-full object-cover media-hover-zoom"
        />
        <span className="absolute top-3 left-3 font-mono text-xs bg-[#033624]/90 text-white px-2.5 py-1 rounded-full border border-emerald-700">
          Satellite Orthophoto
        </span>
      </div>
      <div className="relative overflow-hidden bg-[#064E3B]">
        <img
          src={stage.rightImg}
          width={stage.rightW}
          height={stage.rightH}
          alt="Geo-tagged field inspection photo"
          className="h-full w-full object-cover media-hover-zoom"
        />
        <span className="absolute top-3 left-3 font-mono text-xs bg-[#033624]/90 text-white px-2.5 py-1 rounded-full border border-emerald-700">
          Field Photo
        </span>
      </div>
      <div className="sm:col-span-2 bg-[#033624] px-4 py-2.5 flex items-center justify-between text-xs font-mono text-emerald-100">
        <span>{stage.tag}</span>
        <span className="text-[#34D399]">Verified Record Pair</span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const { lang, tx } = useLanguage();
  const isHi = lang === 'hi';
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [deviceTab, setDeviceTab] = useState('overview');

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

  const totalProjectsCount = preview?.summary?.totalProjects ?? 0;
  const totalSanctioned = preview?.summary?.totalSanctioned ?? 0;
  const totalReleased = preview?.summary?.totalReleased ?? 0;
  const totalExpenditure = preview?.summary?.totalExpenditure ?? 0;
  const utilizationRatio =
    totalSanctioned > 0 ? Math.min(100, Math.round((totalExpenditure / totalSanctioned) * 100)) : 64;

  return (
    <div className="bg-white text-[#092218]">
      {/* HERO: Dribbble-Inspired Pure White & Emerald Radial Composition with Orbital Micro-Widgets */}
      <section className="relative overflow-hidden border-b border-[#D1FAE5] surface-hero-emerald-white pt-6 pb-0 sm:pt-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Live Telemetry Pill (Real Data Store & AI Service Status) */}
          <div className="flex justify-center animate-settle">
            <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-[#D1FAE5] bg-white/95 px-4 py-1.5 shadow-[0_6px_18px_-10px_rgba(3,54,36,0.18)] text-xs font-medium text-[#064E3B]">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#033624] text-white font-mono text-[10px] font-bold">
                N
              </span>
              <span className="font-semibold text-[#092218]">
                {projectsPreviewQuery.isLoading
                  ? tx('Syncing ledger…', 'डेटा सिंक हो रहा है…')
                  : `${totalProjectsCount} ${tx('Registered Works', 'पंजीकृत कार्य')}`}
              </span>
              <span className="text-[#A7F3D0]">·</span>
              <StatusBadge
                status={
                  health?.database?.status ||
                  (healthQuery.isError ? 'disconnected' : 'pending')
                }
              />
              <StatusBadge
                status={
                  health?.aiService?.status ||
                  (healthQuery.isError ? 'unreachable' : 'pending')
                }
              />
            </div>
          </div>

          {(healthQuery.isError || projectsPreviewQuery.isError) &&
          !healthQuery.isFetching &&
          !projectsPreviewQuery.isFetching ? (
            <div className="mx-auto mt-3 max-w-md flex flex-wrap items-center justify-between gap-2 rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-xs text-[#991B1B]">
              <span>Backend API is currently unavailable or restarting.</span>
              <button
                type="button"
                onClick={() => {
                  healthQuery.refetch();
                  projectsPreviewQuery.refetch();
                }}
                className="rounded-full bg-[#991B1B] px-3 py-0.5 font-semibold text-white hover:bg-red-800 cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : null}

          {/* Centered 2-Line Editorial Serif Headline */}
          <div className="mx-auto mt-4 max-w-3xl text-center">
            <h1
              className={`font-editorial text-4xl font-semibold text-[#033624] sm:text-6xl lg:text-[4.15rem] ${
                isHi ? 'leading-[1.35]' : 'leading-[1.06]'
              }`}
            >
              <span className="reveal-line-wrap">
                <span className="reveal-line">
                  {tx('Every Public Rupee', 'हर सरकारी रुपया')}
                </span>
              </span>
              <span className="reveal-line-wrap">
                <span className="reveal-line reveal-line-delay-1 text-[#047857]">
                  {tx('Verified by Ground Proof.', 'ज़मीनी साक्ष्य से सत्यापित।')}
                </span>
              </span>
            </h1>

            <p className="animate-settle-delay mx-auto mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-[#435A4F]">
              {tx(
                'Nigrani connects Panchayat GIS coordinates, AI duplicate photo detection, invoice graphs, and treasury ledgers in one transparent civic platform.',
                'निगरानी ग्राम पंचायत के GIS मानचित्र, AI डुप्लीकेट फ़ोटो जांच, चालान ग्राफ़ और बजट लेज़र को एक पारदर्शी मंच पर जोड़ता है।'
              )}
            </p>

            {/* Primary Pill CTA + Secondary Walkthrough Link */}
            <div className="animate-settle-delay mt-7 flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-2 rounded-full surface-emerald-pill px-7 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
                >
                  <span>{tx('Explore GIS & Projects', 'GIS व परियोजनाएं देखें')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                {isAuthenticated && user ? (
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-white px-6 py-3 text-sm font-semibold text-[#033624] hover:bg-[#ECFDF5] transition-colors active:scale-[0.985]"
                  >
                    <span>{tx(`Open ${user.role} console`, 'कार्यक्षेत्र खोलें')}</span>
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-white px-6 py-3 text-sm font-semibold text-[#033624] hover:bg-[#ECFDF5] transition-colors active:scale-[0.985]"
                  >
                    <KeyRound className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                    <span>{tx('Sign In & Access IDs', 'लॉगिन व एक्सेस आईडी')}</span>
                  </Link>
                )}
              </div>

              <a
                href="#verification-showcase"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#064E3B] hover:text-[#033624] transition-colors py-1"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#A7F3D0] bg-white">
                  <Play className="h-2.5 w-2.5 fill-[#047857] text-[#047857] ml-0.5" aria-hidden="true" />
                </span>
                <span>
                  {tx('Inspect live 5-stage audit & intelligence graph', '5-चरणीय सत्यापन व खुफिया ग्राफ़ देखें')}
                </span>
                <span className="font-mono text-[#6B877A]">(5 stages)</span>
              </a>
            </div>
          </div>

          {/* CENTERPIECE: Concentric Orbital Rings + Cropped Audit Device + 6 Emerald-White Floating Cards */}
          <div className="relative mx-auto mt-7 max-w-5xl pt-2 lg:h-[430px]">
            {/* Thin Architectural Concentric Rings (pure GPU transform rotation) */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute left-1/2 top-[290px] -translate-x-1/2 -translate-y-1/2"
            >
              <div className="h-[540px] w-[540px] rounded-full border border-[#D1FAE5]/90 orbit-ring-slow flex items-center justify-center">
                <div className="h-2 w-2 rounded-full bg-[#34D399] -translate-y-[270px]" />
              </div>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute left-1/2 top-[300px] -translate-x-1/2 -translate-y-1/2"
            >
              <div className="h-[740px] w-[740px] rounded-full border border-dashed border-[#D1FAE5]/80 orbit-ring-reverse" />
            </div>

            {/* Desktop Floating Orbital Cards: Left Wing */}
            <div className="hidden lg:block">
              {/* Top-Left: Mint-Emerald AI Verification Card */}
              <div className="orbit-enter-1 absolute left-2 xl:left-6 top-2 z-20 w-[236px]">
                <div className="orbit-float-a rounded-2xl border border-[#A7F3D0] surface-emerald-mist p-3.5 shadow-[0_18px_38px_-18px_rgba(3,54,36,0.22)]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#033624]">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white text-[#047857] border border-[#A7F3D0]">
                      <ScanSearch className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span>Screen duplicate photo</span>
                  </div>
                  <div className="mt-2.5 rounded-xl bg-white p-2.5 border border-[#D1FAE5] flex items-center gap-2.5">
                    <img
                      src="/evidence/field-road-paving.jpg"
                      width={48}
                      height={48}
                      alt="Site photo sample"
                      className="h-10 w-10 rounded-lg object-cover shrink-0 border border-[#D1FAE5]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#092218] truncate">OpenCV + pHash</p>
                      <p className="text-[11px] font-medium text-[#047857] truncate">
                        Comparing site hashes…
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mid-Left: Pill Badge */}
              <div className="orbit-enter-2 absolute left-0 xl:left-2 top-[198px] z-20">
                <div className="orbit-float-b inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-gradient-to-r from-[#D1FAE5] to-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#033624] shadow-sm">
                  <Network className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                  <span>Cross-project graph</span>
                </div>
              </div>

              {/* Lower-Left: Emerald Gradient Metric Tile */}
              <div className="orbit-enter-3 absolute left-14 xl:left-20 top-[248px] z-20 w-[196px]">
                <div className="orbit-float-a rounded-2xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] via-[#F7FCF9] to-white p-4 shadow-[0_18px_36px_-18px_rgba(3,54,36,0.18)]">
                  <p className="text-[10px] font-semibold text-[#047857]">Graph Verified</p>
                  <p className="mt-0.5 text-xs text-[#435A4F]">Public Registry</p>
                  <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#033624]">
                    {projectsPreviewQuery.isLoading ? '…' : `${totalProjectsCount} Works`}
                  </p>
                  <Link
                    to="/projects"
                    className="mt-3 block w-full rounded-lg border border-[#D1FAE5] bg-white py-1.5 text-center text-[11px] font-semibold text-[#033624] hover:bg-[#ECFDF5] transition-colors"
                  >
                    Open Registry
                  </Link>
                </div>
              </div>

              {/* Top-Right: Geo-Fence Check Widget */}
              <div className="orbit-enter-1 absolute right-2 xl:right-8 top-6 z-20 w-[238px]">
                <div className="orbit-float-b rounded-2xl border border-[#D1FAE5] bg-gradient-to-r from-[#ECFDF5] to-white p-3.5 shadow-[0_18px_38px_-18px_rgba(3,54,36,0.18)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono text-[#047857]">EXIF + GPS Geofence</p>
                    <p className="mt-0.5 text-xs font-bold text-[#092218] truncate">
                      {featuredProject?.village || 'Kheri Corridor'} · 3.9 m
                    </p>
                  </div>
                  <div className="flex items-center -space-x-2 shrink-0">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#A7F3D0] bg-white text-[#047857]">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <img
                      src="/evidence/sat-road-after.jpg"
                      width={32}
                      height={32}
                      alt="Satellite pass"
                      className="h-8 w-8 rounded-full object-cover border-2 border-white"
                    />
                  </div>
                </div>
              </div>

              {/* Mid-Right: Deep Emerald Gradient Chip */}
              <div className="orbit-enter-2 absolute right-0 xl:right-2 top-[168px] z-20">
                <div className="orbit-float-a inline-flex items-center gap-2 rounded-xl surface-emerald-pill px-4 py-2 text-xs font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
                  <span>Matching invoices…</span>
                </div>
              </div>

              {/* Lower-Right: Elevated Frosted White Site Proof Widget */}
              <div className="orbit-enter-3 absolute right-8 xl:right-14 top-[236px] z-20 w-[244px]">
                <div className="orbit-float-b rounded-2xl border border-[#D1FAE5] bg-white p-3.5 shadow-[0_22px_44px_-20px_rgba(3,54,36,0.22)] space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/evidence/sat-school-block.jpg"
                      width={48}
                      height={48}
                      alt="Mandore school roof verification"
                      className="h-11 w-11 rounded-lg object-cover border border-[#D1FAE5] shrink-0"
                    />
                    <p className="text-xs font-semibold text-[#092218] leading-snug">
                      Verify roof progress &amp; invoice trails
                    </p>
                  </div>
                  <div className="rounded-lg bg-gradient-to-r from-[#D1FAE5]/80 to-[#ECFDF5] px-3 py-1.5 flex items-center gap-2 text-[11px] font-medium text-[#064E3B]">
                    <FileText className="h-3.5 w-3.5 text-[#047857] shrink-0" aria-hidden="true" />
                    <span>INV-RJ-2026-1045 cross-checked</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Central Cropped Audit Device Mockup (Live Database Figures) */}
            <div className="relative z-10 mx-auto max-w-[330px] device-frame-enter">
              <div className="rounded-t-[34px] border-x-[6px] border-t-[6px] border-[#033624] bg-white px-4 pt-3 pb-6 shadow-[0_24px_60px_-20px_rgba(3,54,36,0.3)]">
                {/* Device Top Pill / Dynamic Notch */}
                <div className="flex items-center justify-between text-[10px] font-mono text-[#435A4F] px-1">
                  <span>LIVE</span>
                  <span className="h-3.5 w-20 rounded-full bg-[#033624]" aria-hidden="true" />
                  <span>{health?.database?.status === 'connected' ? 'SYNC' : 'INIT'}</span>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#435A4F]">Public Audit Ledger</p>
                    <h2 className="font-display text-lg font-bold text-[#033624]">Overview</h2>
                  </div>
                  <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#047857]">
                    {featuredProject?.projectId || 'NGR-RJ-2026'}
                  </span>
                </div>

                {/* Inner Target Progress Card */}
                <div className="mt-3 rounded-2xl border border-[#D1FAE5] bg-gradient-to-br from-[#F7FCF9] to-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#092218]">
                      {utilizationRatio}% Utilized of Sanctioned
                    </span>
                    <span className="font-mono text-[10px] text-[#047857]">
                      {totalProjectsCount} Works
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#ECFDF5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#34D399] transition-all duration-700"
                      style={{ width: `${utilizationRatio}%` }}
                    />
                  </div>
                </div>

                {/* Inner Funds Card */}
                <div className="mt-2.5 rounded-2xl border border-[#D1FAE5] bg-white p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#435A4F]">
                    <span className="font-mono">TREASURY · RJ</span>
                    <span>Released: {formatINR(totalReleased)}</span>
                  </div>
                  <p className="text-[11px] text-[#435A4F]">Sanctioned Public Allocation</p>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#033624]">
                    {projectsPreviewQuery.isLoading ? '₹ ...' : formatINR(totalSanctioned)}
                  </p>
                </div>

                {/* Interactive Device Bottom Mode Chips */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
                  {[
                    { id: 'overview', label: 'Details' },
                    { id: 'evidence', label: 'Satellite' },
                    { id: 'graph', label: 'AI Graph' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDeviceTab(tab.id)}
                      className={`rounded-full py-1.5 transition-colors cursor-pointer ${
                        deviceTab === tab.id
                          ? 'bg-[#033624] text-white'
                          : 'border border-[#D1FAE5] bg-[#ECFDF5] text-[#064E3B] hover:bg-[#D1FAE5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {deviceTab !== 'overview' ? (
                  <div className="mt-2.5 rounded-xl border border-[#D1FAE5] bg-[#F4FBF7] p-2.5 flex items-center gap-2.5 animate-shutter">
                    <img
                      src={
                        deviceTab === 'evidence'
                          ? '/evidence/sat-road-after.jpg'
                          : '/evidence/field-tank-staging.jpg'
                      }
                      width={44}
                      height={36}
                      alt="Active verification preview"
                      className="h-9 w-11 rounded-lg object-cover shrink-0"
                    />
                    <p className="text-[11px] text-[#064E3B] leading-snug">
                      {deviceTab === 'evidence'
                        ? `${featuredProject?.name || 'Bassi Link Road'} · ${featuredProject?.physicalProgress ?? 64}% progress verified`
                        : 'NetworkX connects duplicate pHash & shared invoice INV-RJ-2026-1045'}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Responsive Tablet/Mobile Companion Bento Cards for Orbit Content */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:hidden pb-8">
              <div className="rounded-2xl border border-[#A7F3D0] surface-emerald-mist p-4">
                <p className="font-mono text-xs font-semibold text-[#047857]">AI Photo Screening</p>
                <p className="mt-1 text-sm font-bold text-[#092218]">OpenCV + ImageHash pHash</p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Detects resized &amp; recompressed photos submitted across multiple projects.
                </p>
              </div>
              <div className="rounded-2xl border border-[#D1FAE5] bg-white p-4">
                <p className="font-mono text-xs font-semibold text-[#047857]">Cross-Project Graph</p>
                <p className="mt-1 text-sm font-bold text-[#092218]">NetworkX Cluster Discovery</p>
                <p className="mt-1 text-xs text-[#435A4F]">
                  Surfaces linked contractors, repeated invoice IDs, and coordinate drift together.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PITCH SECTION: 5 Interconnected Stages */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <FiveStageWorkflowBanner mode="pitch" />
      </section>

      {/* SECTION 2: Interactive 5-Stage Verification Bento Showcase */}
      <section id="verification-showcase" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-editorial text-3xl font-semibold text-[#033624] sm:text-4xl">
              {tx(
                'Five verification stages linking imagery, coordinates, and funds',
                'सैटेलाइट चित्र, AI फ़ोटो जांच, निर्देशांक और बजट के पाँच सत्यापन चरण'
              )}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#435A4F]">
              {tx(
                'Switch stages to inspect the live visual evidence contract, cross-project graph alerts, and governance guardrails.',
                'प्रत्येक चरण का लाइव साक्ष्य अनुबंध, AI डुप्लीकेट जांच और शासन सुरक्षा देखने के लिए टैब बदलें।'
              )}
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#033624] hover:bg-[#D1FAE5] shrink-0 transition-colors"
          >
            <span>{tx('Explore live public registry', 'लाइव सार्वजनिक रजिस्ट्री देखें')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Accountability workflow stages"
          className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-[#D1FAE5] bg-white rounded-2xl overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#D1FAE5] shadow-[0_12px_30px_-20px_rgba(3,54,36,0.18)]"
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
                className={`px-4 py-4 text-left transition-colors duration-200 cursor-pointer ${
                  selected
                    ? 'surface-emerald-pill text-white'
                    : 'bg-white text-[#092218] hover:bg-[#ECFDF5]'
                }`}
              >
                <span
                  className={`block font-mono text-xs ${
                    selected ? 'text-[#A7F3D0]' : 'text-[#047857]'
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
          className="animate-shutter mt-5 grid gap-4 lg:grid-cols-12"
        >
          <div className="lg:col-span-7 border border-[#D1FAE5] rounded-2xl overflow-hidden group shadow-[0_16px_36px_-22px_rgba(3,54,36,0.2)]">
            <StageVisualStage stage={activeStage} />
          </div>

          <div className="lg:col-span-5 grid gap-4">
            <div className="border border-[#D1FAE5] surface-emerald-frost p-6 rounded-2xl flex flex-col justify-between card-lift">
              <div>
                <span className="font-mono text-xs font-semibold text-[#047857]">
                  Stage {activeStage.code} · {activeStage.label}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-[#033624]">
                  {activeStage.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#435A4F]">
                  {activeStage.summary}
                </p>
              </div>
              <p className="mt-4 border-t border-[#D1FAE5] pt-3 font-mono text-xs text-[#092218]">
                {activeStage.rule}
              </p>
            </div>

            <div className="border border-[#A7F3D0] surface-emerald-mist p-5 rounded-2xl flex items-start justify-between gap-3 card-lift">
              <div>
                <span className="font-mono text-xs font-semibold text-[#033624]">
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

      {/* SECTION 3: Asymmetric Emerald & White Accountability Bento */}
      <section className="border-t border-[#D1FAE5] surface-emerald-frost">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-editorial text-3xl font-semibold text-[#033624] sm:text-4xl">
                Accountability controls built against paper compliance
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#435A4F]">
                Asymmetric verification linking physical evidence, cross-project graph clusters, and public transparency.
              </p>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-12">
              <div className="bento-rise bento-delay-1 lg:col-span-6 lg:row-span-2 border border-emerald-950 surface-sidebar-emerald text-white rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_20px_48px_-24px_rgba(3,54,36,0.38)] card-lift">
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
                    <h3 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-white">
                      No project marks Completed without ground proof
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/85">
                      Status transitions are enforced on the server. Independent auditors and
                      administrators verify chronological site photos, budgets, and cross-project graph alerts before closing any work.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-emerald-800 pt-4 font-mono text-xs">
                    <div className="bg-[#064E3B] border border-emerald-700/60 p-3 rounded-xl">
                      <span className="text-emerald-200/80 block">Before</span>
                      <span className="text-white font-semibold">Baseline</span>
                    </div>
                    <div className="bg-[#064E3B] border border-emerald-700/60 p-3 rounded-xl">
                      <span className="text-emerald-200/80 block">During</span>
                      <span className="text-white font-semibold">Geo-tagged</span>
                    </div>
                    <div className="bg-white/95 p-3 rounded-xl">
                      <span className="text-[#047857] block">After</span>
                      <span className="text-[#033624] font-bold">Auditor Sign-Off</span>
                    </div>
                  </div>
                </div>
              </div>

              {ACCOUNTABILITY_BLOCKS.map((item, idx) => (
                <div
                  key={item.code}
                  className={`bento-rise bento-delay-${idx + 2} ${
                    idx === 0 || idx === 3 ? 'lg:col-span-4' : 'lg:col-span-2'
                  } border p-5 rounded-2xl flex flex-col justify-between card-lift ${
                    idx === 0 || idx === 3
                      ? 'border-[#A7F3D0] surface-emerald-mist'
                      : 'border-[#D1FAE5] bg-white'
                  }`}
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#047857]">
                      {item.code}
                    </span>
                    <h3 className="mt-2 font-display text-base font-bold text-[#033624]">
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
      <section className="border-t border-[#D1FAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <h2 className="font-editorial text-3xl font-semibold text-[#033624] sm:text-4xl">
                Four distinct roles with server-enforced boundaries
              </h2>
              <p className="mt-2 text-sm text-[#435A4F] leading-relaxed">
                Every action is verified by JWT authentication, role middleware, and Resend OTP or
                authorized access IDs.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {ROLE_SPECIFICATIONS.map((spec, idx) => (
                <div
                  key={spec.role}
                  className={`border border-[#D1FAE5] p-6 rounded-2xl flex flex-col justify-between card-lift ${
                    idx % 2 === 0 ? 'surface-emerald-frost' : 'bg-white'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#033624]">{spec.role}</h3>
                      <span className="font-mono text-xs text-[#064E3B] border border-[#A7F3D0] bg-white px-3 py-0.5 rounded-full">
                        {spec.gate}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#435A4F]">{spec.summary}</p>
                  </div>
                  <p className="mt-4 border-t border-[#D1FAE5] pt-3 flex items-start gap-2 text-xs text-[#092218]">
                    <ShieldAlert className="h-4 w-4 text-[#047857] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{spec.constraint}</span>
                  </p>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="border border-emerald-950 surface-sidebar-emerald text-white p-8 sm:p-10 rounded-3xl flex flex-col gap-6 md:flex-row md:items-center md:justify-between shadow-[0_24px_48px_-24px_rgba(3,54,36,0.45)]">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#A7F3D0]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Intelligence Graph, Satellite Inspection &amp; Resend OTP Live</span>
            </div>
            <h2 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-white">
              Inspect live projects or launch Auditor &amp; Official workspaces
            </h2>
            <p className="mt-1.5 text-sm text-emerald-100/80 max-w-2xl">
              Use <code className="font-mono text-[#6EE7B7]">AUTHOR-NIGRANI-01</code> or{' '}
              <code className="font-mono text-[#6EE7B7]">JUDGE-AUDITOR-01</code> on the sign-in
              screen to explore the Evidence Intelligence Graph and cross-project alerts.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#033624] hover:bg-[#ECFDF5] transition-colors active:scale-[0.985]"
            >
              Open Sign-In &amp; Access IDs
            </Link>
            <Link
              to="/projects"
              className="rounded-full border border-emerald-400/60 bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors"
            >
              Public Explorer
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
