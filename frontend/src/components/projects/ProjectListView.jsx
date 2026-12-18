import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Calendar, List, Map, MapPin, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';
import { EmptyState, ErrorState, LoadingState } from '../common/StateBlocks';
import { StatusBadge } from '../common/StatusBadge';
import { GisProjectMap } from '../maps/GisProjectMap';

export function ProjectListView({ mode = 'public', userRole = null }) {
  const { tx } = useLanguage();
  const isWorkspace = mode === 'workspace';
  const canCreate = isWorkspace && (userRole === 'official' || userRole === 'admin');
  const detailPrefix = isWorkspace ? '/workspace/projects' : '/projects';
  const [viewMode, setViewMode] = useState('list');

  const [filters, setFilters] = useState({
    search: '',
    category: '',
    status: '',
    district: '',
    gramPanchayat: '',
    overdueOnly: false,
    mine: false,
    assignedToMe: false,
    sortBy: 'newest',
    page: 1,
  });

  const metaQuery = useQuery({
    queryKey: ['project-meta'],
    queryFn: async () => {
      const res = await api.get('/projects/meta');
      return res.data?.data;
    },
  });

  const projectsQuery = useQuery({
    queryKey: ['projects-list', mode, filters],
    queryFn: async () => {
      const params = {
        page: filters.page,
        limit: 10,
        sortBy: filters.sortBy,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.category) params.category = filters.category;
      if (filters.status) params.status = filters.status;
      if (filters.district) params.district = filters.district;
      if (filters.gramPanchayat) params.gramPanchayat = filters.gramPanchayat;
      if (filters.overdueOnly) params.overdueOnly = 'true';
      if (filters.mine) params.mine = 'true';
      if (filters.assignedToMe) params.assignedToMe = 'true';

      const res = await api.get('/projects', { params });
      return res.data;
    },
  });

  const metaData = metaQuery.data;
  const projects = projectsQuery.data?.data?.projects || [];
  const summary = projectsQuery.data?.data?.summary || {
    totalProjects: 0,
    totalSanctioned: 0,
    totalReleased: 0,
    totalExpenditure: 0,
  };
  const pagination = projectsQuery.data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#044E31] sm:text-3xl">
            {isWorkspace
              ? tx('GIS & Infrastructure Project Registry', 'GIS एवं अवसंरचना परियोजना रजिस्ट्री')
              : tx('Public GIS & Infrastructure Explorer', 'सार्वजनिक GIS व अवसंरचना मानचित्र')}
          </h1>
          <p className="mt-1 text-sm text-[#435A4F]">
            {tx(
              'Browse registered public works as structured Bento ledger cards or on the interactive GIS map.',
              'इंटरैक्टिव GIS मानचित्र या बेंटो लेज़र कार्ड पर पंजीकृत सार्वजनिक कार्य देखें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex rounded-full border border-[#D1FAE5] bg-white p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 cursor-pointer transition-colors ${
                viewMode === 'list' ? 'bg-[#033624] text-white' : 'text-[#435A4F] hover:text-[#033624]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tx('Registry Cards', 'परियोजना कार्ड')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-pressed={viewMode === 'map'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 cursor-pointer transition-colors ${
                viewMode === 'map' ? 'bg-[#033624] text-white' : 'text-[#435A4F] hover:text-[#033624]'
              }`}
            >
              <Map className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tx('GIS Map View', 'GIS मानचित्र')}</span>
            </button>
          </div>

          {canCreate ? (
            <Link
              to="/workspace/projects/new"
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{tx('Register Project', 'परियोजना जोड़ें')}</span>
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3 border border-emerald-950 surface-sidebar-emerald text-white p-5 rounded-2xl card-lift">
          <p className="font-mono text-xs text-emerald-200">Matching Works</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums">
            {summary.totalProjects}
          </p>
        </div>
        <div className="lg:col-span-9 border border-[#D1FAE5] surface-emerald-frost p-5 rounded-2xl grid gap-4 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D1FAE5] card-lift">
          <div className="pt-2 sm:pt-0">
            <p className="font-mono text-xs text-[#435A4F]">Sanctioned Funds</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#033624]">
              {formatINR(summary.totalSanctioned)}
            </p>
          </div>
          <div className="pt-2 sm:pt-0 sm:pl-4">
            <p className="font-mono text-xs text-[#435A4F]">Funds Released</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#047857]">
              {formatINR(summary.totalReleased)}
            </p>
          </div>
          <div className="pt-2 sm:pt-0 sm:pl-4">
            <p className="font-mono text-xs text-[#435A4F]">Reported Expenditure</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#092218]">
              {formatINR(summary.totalExpenditure)}
            </p>
          </div>
        </div>
      </div>

      <div className="border border-[#D1FAE5] bg-white p-5 rounded-2xl space-y-3 shadow-[0_12px_30px_-22px_rgba(3,54,36,0.16)]">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="proj-search" className="block text-xs font-medium text-slate-600">
              Search ID, Name, Village, Panchayat, or Contractor
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="proj-search"
                type="search"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                placeholder="e.g. Bassi, NGR-RJ-2026-0001..."
                className="block w-full rounded-[4px] border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#059669] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="proj-category" className="block text-xs font-medium text-slate-600">
              Category
            </label>
            <select
              id="proj-category"
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              {(metaData?.categories || []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="proj-status" className="block text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              id="proj-status"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              {(metaData?.statuses || []).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="proj-district" className="block text-xs font-medium text-slate-600">
              District
            </label>
            <select
              id="proj-district"
              value={filters.district}
              onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value, page: 1 }))}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Districts</option>
              {(metaData?.districts || []).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.overdueOnly}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, overdueOnly: e.target.checked, page: 1 }))
                }
                className="rounded border-slate-300"
              />
              <span>Overdue Deadline Only</span>
            </label>

            {isWorkspace && userRole === 'official' ? (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.mine}
                  onChange={(e) => setFilters((f) => ({ ...f, mine: e.target.checked, page: 1 }))}
                  className="rounded border-slate-300"
                />
                <span>My Registered Projects</span>
              </label>
            ) : null}

            {isWorkspace && userRole === 'auditor' ? (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.assignedToMe}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, assignedToMe: e.target.checked, page: 1 }))
                  }
                  className="rounded border-slate-300"
                />
                <span>Assigned to Me</span>
              </label>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="proj-sort" className="text-xs text-slate-600">
              Sort:
            </label>
            <select
              id="proj-sort"
              value={filters.sortBy}
              onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value, page: 1 }))}
              className="rounded-[4px] border border-slate-300 bg-white px-2.5 py-1 text-xs"
            >
              <option value="newest">Recently Created</option>
              <option value="budgetDesc">Highest Budget</option>
              <option value="deadlineAsc">Earliest Deadline</option>
              <option value="progressDesc">Highest Physical Progress</option>
            </select>
          </div>
        </div>
      </div>

      {projectsQuery.isLoading ? (
        <LoadingState label="Loading public infrastructure projects..." />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(projectsQuery.error)}
          onRetry={() => projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title={tx('No projects matched your filters', 'कोई परियोजना फ़िल्टर से मेल नहीं खाती')}
          description={tx('Try broadening your district, category, or status filters.', 'कृपया जिला, श्रेणी या स्थिति फ़िल्टर बदलें।')}
        />
      ) : viewMode === 'map' ? (
        <GisProjectMap projects={projects} detailPrefix={detailPrefix} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            {projects.map((proj, index) => {
              const delayClass = `bento-delay-${(index % 6) + 1}`;
              return (
                <article
                  key={proj._id}
                  className={`bento-rise ${delayClass} card-lift rounded-2xl border border-[#D1FAE5] bg-gradient-to-br from-white via-[#F9FDFB] to-[#ECFDF5]/60 p-6 shadow-[0_12px_32px_-22px_rgba(3,54,36,0.16)] flex flex-col justify-between gap-5`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#047857]">
                        {proj.projectId} · {proj.category}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={proj.status} />
                        {proj.riskAssessment ? (
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                              proj.riskAssessment.riskScore >= 75
                                ? 'border-red-200 bg-red-50 text-[#991B1B]'
                                : proj.riskAssessment.riskScore >= 50
                                  ? 'border-amber-200 bg-amber-50 text-[#92400E]'
                                  : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                            }`}
                          >
                            Risk {proj.riskAssessment.riskScore}/100 ({proj.riskAssessment.riskLevel})
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <h3 className="mt-3 font-editorial text-xl font-semibold leading-snug text-[#033624]">
                      <Link
                        to={`${detailPrefix}/${proj.projectId}`}
                        className="hover:text-[#047857] transition-colors"
                      >
                        {proj.name}
                      </Link>
                    </h3>

                    <p className="mt-1.5 text-xs text-[#435A4F] leading-relaxed">
                      {proj.department} · {proj.contractorName}
                    </p>

                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#064E3B]">
                      <MapPin className="h-3.5 w-3.5 text-[#047857] shrink-0" aria-hidden="true" />
                      <span>
                        {proj.village}, {proj.gramPanchayat} · Block {proj.block}, {proj.district}
                      </span>
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[#D1FAE5] bg-white p-4">
                    <div>
                      <p className="text-[11px] font-medium text-[#435A4F]">
                        {tx('Sanctioned & Utilized', 'स्वीकृत व व्यय राशि')}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#033624]">
                        {formatINR(proj.sanctionedBudget)}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-[#435A4F]">
                        Spent: {formatINR(proj.reportedExpenditure)} (
                        {proj.metrics?.budgetUtilizationPct ?? 0}%)
                      </p>
                    </div>

                    <div className="sm:border-l sm:border-[#E6F4EC] sm:pl-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#435A4F]">
                          {tx('Physical Progress', 'भौतिक प्रगति')}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[#047857]">
                          {proj.physicalProgress}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-[#ECFDF5] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#34D399] transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, proj.physicalProgress))}%` }}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#435A4F]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-[#047857]" aria-hidden="true" />
                          <span>Due {formatDate(proj.expectedCompletionDate)}</span>
                        </span>
                        {proj.metrics?.isOverdue ? (
                          <span className="inline-flex items-center gap-1 font-mono font-medium text-[#DC2626]">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            {proj.metrics.delayDays}d overdue
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-end">
                    <Link
                      to={`${detailPrefix}/${proj.projectId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] hover:text-[#033624] transition-colors"
                    >
                      <span>{tx('Inspect Record', 'विवरण जांचें')}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#D1FAE5] bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#435A4F]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                className="rounded-full border border-[#D1FAE5] bg-[#F7FCF9] px-4 py-1.5 font-medium text-[#033624] hover:bg-[#ECFDF5] disabled:opacity-40 cursor-pointer transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="rounded-full border border-[#D1FAE5] bg-[#F7FCF9] px-4 py-1.5 font-medium text-[#033624] hover:bg-[#ECFDF5] disabled:opacity-40 cursor-pointer transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
