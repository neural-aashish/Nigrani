import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Map, MapPin, Plus, Satellite, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge, StatusBadge } from '../../components/common/StatusBadge';
import { OfficialPhotoVerifyCard } from '../../components/evidence/OfficialPhotoVerifyCard';
import { OfficialProgressUploadCard } from '../../components/evidence/OfficialProgressUploadCard';
import { SatelliteInspectorPanel } from '../../components/evidence/SatelliteInspectorPanel';
import { GisProjectMap } from '../../components/maps/GisProjectMap';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AI_REQUEST_TIMEOUT_MS, api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

export function SatelliteEvidencePage() {
  const { user } = useAuth();
  const { tx } = useLanguage();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    search: '',
    district: '',
    verdict: '',
  });
  const [selectedId, setSelectedId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showUploadVerify, setShowUploadVerify] = useState(false);
  const [evidenceView, setEvidenceView] = useState('inspector');
  const [checkinForm, setCheckinForm] = useState({
    projectId: 'NGR-RJ-2026-0001',
    title: '',
    stage: 'During',
    latitude: '26.8322',
    longitude: '76.0484',
    notes: '',
  });
  const [checkinFeedback, setCheckinFeedback] = useState(null);

  const evidenceQuery = useQuery({
    queryKey: ['geo-evidence', filters],
    queryFn: async () => {
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.district) params.district = filters.district;
      if (filters.verdict) params.verdict = filters.verdict;
      const res = await api.get('/evidence', { params });
      return res.data?.data;
    },
  });

  const createCheckinMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/evidence', payload, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data;
    },
    onSuccess: async (res) => {
      setCheckinFeedback({ type: 'success', message: res.message });
      setShowCreateForm(false);
      setCheckinForm((prev) => ({ ...prev, title: '', notes: '' }));
      await queryClient.invalidateQueries({ queryKey: ['geo-evidence'] });
      if (res.data?.evidence?._id) {
        setSelectedId(res.data.evidence._id);
      }
    },
    onError: (err) => {
      setCheckinFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const records = evidenceQuery.data?.records || [];
  const summary = evidenceQuery.data?.summary || {
    totalRecords: 0,
    verifiedCount: 0,
    flaggedCount: 0,
    pendingReviewCount: 0,
    districts: [],
  };

  useEffect(() => {
    if (records.length > 0 && (!selectedId || !records.some((r) => r._id === selectedId))) {
      setSelectedId(records[0]._id);
    }
  }, [records, selectedId]);

  const isOfficial = user?.role === 'official';
  const activeRecord = records.find((r) => r._id === selectedId) || records[0] || null;
  const canReview = user?.role === 'auditor' || user?.role === 'admin';
  const canAddCheckin = user?.role === 'auditor' || user?.role === 'official' || user?.role === 'admin';
  const canCheckDuplicate = Boolean(user);

  useEffect(() => {
    if (isOfficial) {
      setShowUploadVerify(true);
    }
  }, [isOfficial]);

  return (
    <div className="space-y-6 animate-settle">
      <header className="border border-emerald-950 bg-[#033624] text-white p-6 rounded-[4px] flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs text-[#6EE7B7]">
            {user?.role === 'auditor'
              ? tx('Auditor Spatial Verification', 'लेखा परीक्षक स्थानिक सत्यापन')
              : isOfficial
                ? tx('Official Progress & Photo Tracker', 'अधिकारी कार्य प्रगति व फ़ोटो ट्रैकर')
                : user?.role === 'admin'
                  ? tx('Admin Spatial & AI Photo Inspector', 'प्रशासक स्थानिक व AI फ़ोटो निरीक्षक')
                  : tx('Citizen Evidence Explorer', 'नागरिक साक्ष्य अन्वेषक')}{' '}
            · Rajasthan
          </span>
          <h1 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">
            {isOfficial
              ? tx('Work Progress & Field Photographs', 'कार्य प्रगति व साइट फ़ोटो')
              : tx('Satellite, GIS & AI Photo Evidence', 'सैटेलाइट, GIS व AI फ़ोटो साक्ष्य')}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/85">
            {isOfficial
              ? tx(
                  'Upload construction photographs with physical completion percentages to track Before, During, and After execution progress.',
                  'पूर्व, निर्माणाधीन व पूर्ण कार्य प्रगति ट्रैक करने हेतु प्रतिशत और साइट फ़ोटो अपलोड करें।'
                )
              : tx(
                  'Inspect before/after satellite orthophotos, interactive GIS boundaries, AI duplicate photo screening, and EXIF GPS digests across public works.',
                  'सार्वजनिक निर्माण कार्यों के पहले/बाद के सैटेलाइट चित्र, GIS मानचित्र, AI डुप्लीकेट फ़ोटो जांच और EXIF GPS विवरण देखें।'
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <DemoBadge label={tx('Demonstration Satellite Dataset', 'प्रदर्शन सैटेलाइट डेटासेट')} />
          {canCheckDuplicate ? (
            <button
              type="button"
              onClick={() => {
                setShowUploadVerify((v) => !v);
                setShowCreateForm(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-3.5 py-2 text-xs font-semibold text-[#033624] hover:bg-emerald-50 cursor-pointer"
            >
              {showUploadVerify ? <X className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
              <span>
                {showUploadVerify
                  ? isOfficial
                    ? tx('Close Upload Form', 'अपलोड फ़ॉर्म बंद करें')
                    : tx('Close AI Photo Check', 'AI जांच बंद करें')
                  : isOfficial
                    ? tx('Upload Progress Photo', 'प्रगति फ़ोटो अपलोड करें')
                    : canAddCheckin
                      ? tx('Upload Photo & Check Duplicate', 'फ़ोटो अपलोड व डुप्लीकेट जांच')
                      : tx('Check Photo Duplicate (AI)', 'डुप्लीकेट फ़ोटो जांच (AI)')}
              </span>
            </button>
          ) : null}
          {canAddCheckin ? (
            <button
              type="button"
              onClick={() => {
                setCheckinFeedback(null);
                setShowCreateForm((v) => !v);
                setShowUploadVerify(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-500/50 bg-[#064E3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
            >
              {showCreateForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showCreateForm ? tx('Close Check-In', 'चेक-इन बंद करें') : tx('Log Geo Check-In', 'जीपीएस चेक-इन')}</span>
            </button>
          ) : null}
        </div>
      </header>

      {canCheckDuplicate && showUploadVerify ? (
        isOfficial ? (
          <OfficialProgressUploadCard
            onSaved={(ev) => {
              if (ev?._id) setSelectedId(ev._id);
            }}
          />
        ) : (
          <OfficialPhotoVerifyCard
            allowUpload={canAddCheckin}
            onVerified={(ev) => {
              if (ev?._id) setSelectedId(ev._id);
            }}
          />
        )
      ) : null}

      {checkinFeedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            checkinFeedback.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {checkinFeedback.message}
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCheckinMutation.mutate({
              ...checkinForm,
              latitude: Number(checkinForm.latitude),
              longitude: Number(checkinForm.longitude),
            });
          }}
          className="border border-[#047857] bg-white p-5 rounded-[4px] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#092218]">
              Record Demo Geo-Tagged Field Check-In
            </h2>
            <span className="font-mono text-xs text-[#047857]">Auto Haversine GPS Drift Check</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="chk-proj" className="block text-xs font-semibold text-[#092218]">
                Project ID
              </label>
              <input
                id="chk-proj"
                required
                value={checkinForm.projectId}
                onChange={(e) => setCheckinForm((f) => ({ ...f, projectId: e.target.value.toUpperCase() }))}
                className="mt-1 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="chk-title" className="block text-xs font-semibold text-[#092218]">
                Inspection Title
              </label>
              <input
                id="chk-title"
                required
                value={checkinForm.title}
                onChange={(e) => setCheckinForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Culvert wing wall concrete check"
                className="mt-1 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="chk-stage" className="block text-xs font-semibold text-[#092218]">
                Stage
              </label>
              <select
                id="chk-stage"
                value={checkinForm.stage}
                onChange={(e) => setCheckinForm((f) => ({ ...f, stage: e.target.value }))}
                className="mt-1 w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
              >
                <option value="Before">Before</option>
                <option value="During">During</option>
                <option value="After">After</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="chk-lat" className="block text-xs font-semibold text-[#092218]">
                Capture Latitude
              </label>
              <input
                id="chk-lat"
                type="number"
                step="any"
                required
                value={checkinForm.latitude}
                onChange={(e) => setCheckinForm((f) => ({ ...f, latitude: e.target.value }))}
                className="mt-1 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="chk-lng" className="block text-xs font-semibold text-[#092218]">
                Capture Longitude
              </label>
              <input
                id="chk-lng"
                type="number"
                step="any"
                required
                value={checkinForm.longitude}
                onChange={(e) => setCheckinForm((f) => ({ ...f, longitude: e.target.value }))}
                className="mt-1 w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={createCheckinMutation.isPending}
                className="w-full rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] cursor-pointer"
              >
                {createCheckinMutation.isPending ? 'Recording…' : 'Save Check-In'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* FILTER BAR & SUMMARY STRIP */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div
          className={`lg:col-span-8 border border-[#DCE7E0] bg-white p-4 rounded-[4px] grid gap-3 ${
            isOfficial ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
          }`}
        >
          <div>
            <label htmlFor="ev-search" className="block text-xs font-medium text-[#435A4F]">
              {isOfficial
                ? tx('Search Project or Village', 'परियोजना या गाँव खोजें')
                : tx('Search Project, Village, or Verdict', 'परियोजना, गाँव या परिणाम खोजें')}
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#435A4F]" />
              <input
                id="ev-search"
                type="search"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="Bassi, Tank, NGR-RJ..."
                className="block w-full rounded-[4px] border border-[#DCE7E0] py-2 pl-9 pr-3 text-sm focus:border-[#047857] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label htmlFor="ev-district" className="block text-xs font-medium text-[#435A4F]">
              District
            </label>
            <select
              id="ev-district"
              value={filters.district}
              onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value }))}
              className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm focus:border-[#047857] focus:outline-none"
            >
              <option value="">All Districts</option>
              {summary.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          {!isOfficial ? (
            <div>
              <label htmlFor="ev-verdict" className="block text-xs font-medium text-[#435A4F]">
                AI Screening Verdict
              </label>
              <select
                id="ev-verdict"
                value={filters.verdict}
                onChange={(e) => setFilters((f) => ({ ...f, verdict: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm focus:border-[#047857] focus:outline-none"
              >
                <option value="">{tx('All Verdicts', 'सभी AI परिणाम')}</option>
                <option value="Verified Match">Verified Match</option>
                <option value="Duplicate Detected">Duplicate Detected</option>
                <option value="Blurry / Low Quality">Blurry / Low Quality</option>
                <option value="Progress Mismatch">Progress Mismatch</option>
                <option value="Coordinate Drift">Coordinate Drift</option>
                <option value="Pending Review">Pending Review</option>
              </select>
            </div>
          ) : null}
        </div>

        <div
          className={`lg:col-span-4 border border-[#DCE7E0] bg-white p-4 rounded-[4px] grid divide-x divide-[#DCE7E0] ${
            isOfficial ? 'grid-cols-2' : 'grid-cols-3'
          }`}
        >
          <div className="pr-3">
            <p className="font-mono text-xs text-[#435A4F]">{tx('Captures', 'कुल फ़ोटो')}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#092218]">
              {summary.totalRecords}
            </p>
          </div>
          {isOfficial ? (
            <div className="pl-3">
              <p className="font-mono text-xs text-[#435A4F]">{tx('Districts Tracked', 'जिले')}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#047857]">
                {summary.districts.length}
              </p>
            </div>
          ) : (
            <>
              <div className="px-3">
                <p className="font-mono text-xs text-[#435A4F]">{tx('Verified', 'सत्यापित')}</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#047857]">
                  {summary.verifiedCount}
                </p>
              </div>
              <div className="pl-3">
                <p className="font-mono text-xs text-[#435A4F]">{tx('Flagged', 'चिह्नित')}</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#B91C1C]">
                  {summary.flaggedCount}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[4px] border border-[#DCE7E0] bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setEvidenceView('inspector')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 cursor-pointer transition-colors ${
              evidenceView === 'inspector' ? 'bg-[#033624] text-white' : 'text-[#435A4F]'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isOfficial
                ? tx('Progress & Photo Inspector', 'प्रगति व फ़ोटो निरीक्षक')
                : tx('Satellite & Photo Inspector', 'सैटेलाइट व फ़ोटो निरीक्षक')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setEvidenceView('map')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 cursor-pointer transition-colors ${
              evidenceView === 'map' ? 'bg-[#033624] text-white' : 'text-[#435A4F]'
            }`}
          >
            <Map className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tx('GIS Spatial Map', 'GIS स्थानिक मानचित्र')}</span>
          </button>
        </div>

        {user?.role === 'admin' ? (
          <Link
            to="/workspace/drones"
            className="text-xs font-semibold text-[#047857] hover:text-[#033624]"
          >
            {tx('Need aerial orthophotos? Connect with Drone Providers →', 'हवाई सर्वे चाहिए? ड्रोन प्रदाताओं से जुड़ें →')}
          </Link>
        ) : null}
      </div>

      {evidenceView === 'map' ? (
        <GisProjectMap
          projects={records
            .map((r) => r.projectInfo)
            .filter(Boolean)
            .filter((p, idx, arr) => arr.findIndex((x) => x.projectId === p.projectId) === idx)}
          detailPrefix="/workspace/projects"
        />
      ) : null}

      {/* SITE PICKER RIBBON */}
      {evidenceQuery.isLoading ? (
        <LoadingState label="Loading satellite & geo-tagged passes…" />
      ) : evidenceQuery.isError ? (
        <ErrorState
          title="Could not load evidence records"
          message={getApiErrorMessage(evidenceQuery.error)}
          onRetry={() => evidenceQuery.refetch()}
        />
      ) : records.length === 0 ? (
        <EmptyState
          title="No satellite records matched"
          description="Clear search filters or run project seeding (`npm run seed:projects`) in backend/."
        />
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {records.map((item) => {
              const selected = activeRecord?._id === item._id;
              const proj = item.projectInfo || {};
              return (
                <button
                  key={item._id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedId(item._id)}
                  className={`text-left border rounded-[4px] p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#047857] bg-[#ECFDF5]'
                      : 'border-[#DCE7E0] bg-white hover:bg-[#F7FAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#047857]">
                      {item.projectId}
                    </span>
                    <StatusBadge status={item.auditorReview?.status || 'Unreviewed'} />
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#092218] line-clamp-1">
                    {proj.name || item.title}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#435A4F]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                      {proj.village}, {proj.district}
                    </span>
                    <span className="font-mono">
                      {proj.reportedExpenditure !== undefined
                        ? `${formatINR(proj.reportedExpenditure)} · ${proj.physicalProgress}%`
                        : item.stage}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeRecord ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#435A4F]">
                  Inspecting project{' '}
                  <strong className="text-[#092218]">{activeRecord.projectInfo?.name}</strong> (
                  {activeRecord.projectInfo?.gramPanchayat}, {activeRecord.projectInfo?.district})
                </p>
                <Link
                  to={`/workspace/projects/${activeRecord.projectId}`}
                  className="text-xs font-semibold text-[#047857] hover:text-[#033624]"
                >
                  Open full financial &amp; lifecycle ledger →
                </Link>
              </div>
              <SatelliteInspectorPanel
                key={activeRecord._id}
                record={activeRecord}
                canReview={canReview}
                hideAiChecks={isOfficial}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
