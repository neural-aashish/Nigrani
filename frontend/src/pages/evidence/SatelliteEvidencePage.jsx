import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge, StatusBadge } from '../../components/common/StatusBadge';
import { SatelliteInspectorPanel } from '../../components/evidence/SatelliteInspectorPanel';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

export function SatelliteEvidencePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    search: '',
    district: '',
    verdict: '',
  });
  const [selectedId, setSelectedId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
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
      const res = await api.post('/evidence', payload);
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

  const activeRecord = records.find((r) => r._id === selectedId) || records[0] || null;
  const canReview = user?.role === 'auditor' || user?.role === 'admin';
  const canAddCheckin = user?.role === 'auditor' || user?.role === 'official' || user?.role === 'admin';

  return (
    <div className="space-y-6 animate-settle">
      <header className="border border-emerald-950 bg-[#033624] text-white p-6 rounded-[4px] flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs text-[#6EE7B7]">
            {user?.role === 'auditor' ? 'Auditor Spatial Verification' : 'Citizen Evidence Explorer'} ·
            Rajasthan
          </span>
          <h1 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">
            Satellite &amp; Geo-Tagged Evidence
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/85">
            Inspect before/after satellite orthophotos, GeoJSON boundary polygons, EXIF GPS coordinates,
            and SHA-256 digests across registered public infrastructure sites.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <DemoBadge label="Demonstration Satellite Dataset" />
          {canAddCheckin ? (
            <button
              type="button"
              onClick={() => {
                setCheckinFeedback(null);
                setShowCreateForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-3.5 py-2 text-xs font-semibold text-[#033624] hover:bg-emerald-50 cursor-pointer"
            >
              {showCreateForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showCreateForm ? 'Close Check-In' : 'Log Geo Check-In'}</span>
            </button>
          ) : null}
        </div>
      </header>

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
        <div className="lg:col-span-8 border border-[#DCE7E0] bg-white p-4 rounded-[4px] grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ev-search" className="block text-xs font-medium text-[#435A4F]">
              Search Project, Village, or Verdict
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
              <option value="">All Verdicts</option>
              <option value="Verified Match">Verified Match</option>
              <option value="Progress Mismatch">Progress Mismatch</option>
              <option value="Coordinate Drift">Coordinate Drift</option>
              <option value="Pending Review">Pending Review</option>
            </select>
          </div>
        </div>

        <div className="lg:col-span-4 border border-[#DCE7E0] bg-white p-4 rounded-[4px] grid grid-cols-3 divide-x divide-[#DCE7E0]">
          <div className="pr-3">
            <p className="font-mono text-xs text-[#435A4F]">Captures</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#092218]">
              {summary.totalRecords}
            </p>
          </div>
          <div className="px-3">
            <p className="font-mono text-xs text-[#435A4F]">Verified</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#047857]">
              {summary.verifiedCount}
            </p>
          </div>
          <div className="pl-3">
            <p className="font-mono text-xs text-[#435A4F]">Flagged</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#B91C1C]">
              {summary.flaggedCount}
            </p>
          </div>
        </div>
      </div>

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
              <SatelliteInspectorPanel key={activeRecord._id} record={activeRecord} canReview={canReview} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
