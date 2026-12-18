import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Camera, Edit3, Fingerprint, Network } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FiveStageWorkflowBanner } from '../../components/common/FiveStageWorkflowBanner';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfficialPhotoVerifyCard } from '../../components/evidence/OfficialPhotoVerifyCard';
import { OfficialProgressUploadCard } from '../../components/evidence/OfficialProgressUploadCard';
import { SatelliteInspectorPanel } from '../../components/evidence/SatelliteInspectorPanel';
import { ProjectStageFourFivePanel } from '../../components/projects/ProjectStageFourFivePanel';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';

export function ProjectDetailPage({ mode = 'public' }) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { tx } = useLanguage();
  const queryClient = useQueryClient();
  const isWorkspace = mode === 'workspace';
  const backPath = isWorkspace ? '/workspace/projects' : '/projects';

  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (requestedTab) setActiveTab(requestedTab);
  }, [searchParams]);

  const [statusForm, setStatusForm] = useState({
    toStatus: '',
    physicalProgress: '',
    reason: '',
  });

  const [trancheForm, setTrancheForm] = useState({
    amount: '',
    releaseDate: '2026-06-01',
    referenceNumber: '',
    remarks: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    sanctionedAmount: '',
    reportedExpenditure: '',
    reason: '',
  });

  const [selectedAuditorId, setSelectedAuditorId] = useState('');

  const detailQuery = useQuery({
    queryKey: ['project-detail', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${encodeURIComponent(id)}`);
      return res.data?.data;
    },
  });

  const timelineQuery = useQuery({
    queryKey: ['project-timeline', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${encodeURIComponent(id)}/timeline`);
      return res.data?.data;
    },
    enabled: Boolean(detailQuery.data?.project),
  });

  const metaQuery = useQuery({
    queryKey: ['project-meta'],
    queryFn: async () => {
      const res = await api.get('/projects/meta');
      return res.data?.data;
    },
    enabled: isWorkspace && user?.role === 'admin' && Boolean(detailQuery.data?.project),
  });

  const evidenceQuery = useQuery({
    queryKey: ['project-evidence', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${encodeURIComponent(id)}/evidence`);
      return res.data?.data?.records || [];
    },
    enabled: Boolean(detailQuery.data?.project),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['project-detail', id] });
    queryClient.invalidateQueries({ queryKey: ['project-timeline', id] });
    queryClient.invalidateQueries({ queryKey: ['projects-list'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
    queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
  };

  const statusMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.patch(`/projects/${encodeURIComponent(id)}/status`, payload);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setStatusForm({ toStatus: '', physicalProgress: '', reason: '' });
      invalidateAll();
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const trancheMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post(`/projects/${encodeURIComponent(id)}/budget/tranches`, payload);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setTrancheForm({ amount: '', releaseDate: '2026-06-01', referenceNumber: '', remarks: '' });
      invalidateAll();
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const budgetMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put(`/projects/${encodeURIComponent(id)}/budget`, payload);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setBudgetForm({ sanctionedAmount: '', reportedExpenditure: '', reason: '' });
      invalidateAll();
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const auditorMutation = useMutation({
    mutationFn: async (auditorId) => {
      const res = await api.patch(`/projects/${encodeURIComponent(id)}/assign-auditor`, {
        auditorId,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      invalidateAll();
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const shellWrap = (content) =>
    isWorkspace ? (
      content
    ) : (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">{content}</div>
    );

  if (detailQuery.isLoading) {
    return shellWrap(<LoadingState label="Loading infrastructure project record..." />);
  }

  if (detailQuery.isError) {
    const status = detailQuery.error?.response?.status;
    if (status === 403 || status === 404) {
      return shellWrap(
        <div className="border border-[#DCE7E0] bg-white p-8 rounded-[4px] space-y-4">
          <p className="font-mono text-xs uppercase text-[#047857]">
            {status === 403 ? 'Restricted Draft Record' : 'Record Not Found'}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#092218]">
            {status === 403 ? 'This project is currently in Draft status' : 'Project record unavailable'}
          </h1>
          <p className="text-sm leading-relaxed text-[#435A4F] max-w-2xl">
            {getApiErrorMessage(detailQuery.error)}
          </p>
          <div className="pt-2">
            <Link
              to={backPath}
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Browse Published Projects</span>
            </Link>
          </div>
        </div>
      );
    }

    return shellWrap(
      <ErrorState
        title="Unable to load project"
        message={getApiErrorMessage(detailQuery.error)}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const project = detailQuery.data?.project;
  const budget = detailQuery.data?.budget;
  const metrics = project?.metrics || {};
  const allowedNext = project?.allowedNextStatuses || [];
  const timelineEvents = timelineQuery.data?.events || [];

  const canEditDetails =
    isWorkspace &&
    user &&
    ((user.role === 'admin' && project.status !== 'Closed') ||
      (user.role === 'official' &&
        project.createdBy?._id === user._id &&
        !['Completed', 'Closed'].includes(project.status)));

  const canEditBudget = canEditDetails;
  const showVarianceNotice = metrics.expenditureProgressGapPct >= 25;

  return shellWrap(
    <div className="space-y-6 animate-settle">
      <div className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#044E31]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Projects</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={project.status} />
            <Link
              to={`${isWorkspace ? '/workspace/site-dna' : '/site-dna'}?projectId=${project.projectId}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5]"
            >
              <Fingerprint className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
              <span>{tx('SiteDNA Profile', 'साइटडीएनए प्रोफ़ाइल')}</span>
            </Link>
            {isWorkspace && user && ['auditor', 'admin'].includes(user.role) ? (
              <Link
                to={`/workspace/intelligence-graph?projectId=${project.projectId}`}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#047857] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5]"
              >
                <Network className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                <span>{tx('Inspect in Graph', 'ग्राफ़ में जांचें')}</span>
              </Link>
            ) : null}
            {isWorkspace && user && ['official', 'auditor', 'admin'].includes(user.role) ? (
              <button
                type="button"
                onClick={() => setActiveTab('evidence')}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tx('Upload Photo & AI Check', 'फ़ोटो अपलोड व AI जांच')}</span>
              </button>
            ) : null}
            {canEditDetails ? (
              <Link
                to={`/workspace/projects/${project.projectId}/edit`}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#044E31] hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Project</span>
              </Link>
            ) : null}
          </div>
        </div>

        <div>
          <p className="font-mono text-xs font-medium text-[#059669]">{project.projectId}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#044E31] sm:text-3xl">
            {project.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {project.category} • {project.department} • {project.village}, {project.gramPanchayat},{' '}
            {project.district}
          </p>
        </div>

        {metrics.isOverdue ? (
          <div className="rounded-[4px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-[#92400E] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <span>
              Project has exceeded expected completion date ({formatDate(project.expectedCompletionDate)})
              by {metrics.delayDays} day(s).
            </span>
          </div>
        ) : null}

        {showVarianceNotice ? (
          <div className="rounded-[4px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-[#92400E]">
            <strong>Financial-Physical Variance Notice:</strong> Reported budget utilization (
            {metrics.budgetUtilizationPct}%) exceeds reported physical progress (
            {project.physicalProgress}%) by {metrics.expenditureProgressGapPct} percentage points.
            Manual audit review is recommended to confirm milestone advances or material procurement.
          </div>
        ) : null}
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <FiveStageWorkflowBanner
        mode="project"
        project={project}
        activeTab={activeTab}
        onSelectStage={setActiveTab}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="border border-slate-200 bg-white p-4 rounded-[4px]">
          <p className="font-mono text-xs uppercase text-slate-500">Sanctioned</p>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#044E31]">
            {formatINR(project.sanctionedBudget)}
          </p>
        </div>
        <div className="border border-slate-200 bg-white p-4 rounded-[4px]">
          <p className="font-mono text-xs uppercase text-slate-500">Released</p>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#059669]">
            {formatINR(project.fundsReleased)}
          </p>
          <p className="font-mono text-xs text-slate-500">{metrics.fundReleasePct}% of sanctioned</p>
        </div>
        <div className="border border-slate-200 bg-white p-4 rounded-[4px]">
          <p className="font-mono text-xs uppercase text-slate-500">Expenditure</p>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#044E31]">
            {formatINR(project.reportedExpenditure)}
          </p>
          <p className="font-mono text-xs text-slate-500">
            {metrics.budgetUtilizationPct}% utilized
          </p>
        </div>
        <div className="border border-slate-200 bg-white p-4 rounded-[4px]">
          <p className="font-mono text-xs uppercase text-slate-500">Remaining</p>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#044E31]">
            {formatINR(metrics.remainingBudget)}
          </p>
        </div>
        <div className="border border-slate-200 bg-white p-4 rounded-[4px]">
          <p className="font-mono text-xs uppercase text-slate-500">Risk &amp; Progress</p>
          <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-[#16A34A]">
            {project.physicalProgress}%{' '}
            <span
              className={`ml-1 font-mono text-xs ${
                (project.riskAssessment?.riskScore ?? 0) >= 50
                  ? 'text-[#B91C1C]'
                  : 'text-[#047857]'
              }`}
            >
              · Risk {project.riskAssessment?.riskScore ?? 0}/100
            </span>
          </p>
          <p className="font-mono text-xs text-slate-500">
            Due {formatDate(project.expectedCompletionDate)}
          </p>
        </div>
      </div>

      <div className="border-b border-[#DCE7E0] flex gap-2 overflow-x-auto">
        {[
          { id: 'overview', label: tx('1. Overview & ID', '1. सारांश व पहचान') },
          {
            id: 'evidence',
            label:
              user?.role === 'official'
                ? `${tx('2. Progress & Field Photos', '2. प्रगति व साइट फ़ोटो')} (${evidenceQuery.data?.length ?? 0})`
                : `${tx('2–3. Capture & Verify AI', '2–3. साक्ष्य व AI जांच')} (${evidenceQuery.data?.length ?? 0})`,
          },
          {
            id: 'audit-act',
            label:
              user?.role === 'official'
                ? `${tx('4. Risk Summary & Responses', '4. जोखिम व स्पष्टीकरण')} (${project.riskAssessment?.riskScore ?? 0}/100)`
                : `${tx('4–5. Audit Risk & Action', '4–5. ऑडिट जोखिम व कार्रवाई')} (${project.riskAssessment?.riskScore ?? 0}/100)`,
          },
          { id: 'budget', label: tx('Budget & Fund Tranches', 'बजट और किस्त लेज़र') },
          { id: 'lifecycle', label: tx('Status Lifecycle & Timeline', 'स्थिति और समयरेखा') },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#047857] text-[#033624]'
                : 'border-transparent text-[#435A4F] hover:text-[#092218]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'audit-act' ? (
        <ProjectStageFourFivePanel
          project={project}
          complaints={detailQuery.data?.complaints || []}
          auditActions={detailQuery.data?.auditActions || []}
          user={user}
          isWorkspace={isWorkspace}
          onFeedback={setFeedback}
        />
      ) : null}

      {activeTab === 'evidence' ? (
        <div className="space-y-6">
          {isWorkspace && user && user.role === 'official' ? (
            <OfficialProgressUploadCard
              projectId={project.projectId}
              defaultLat={project.latitude}
              defaultLng={project.longitude}
              currentProgress={project.physicalProgress}
              defaultStage={
                project.status === 'Completed' || project.status === 'Pending Verification'
                  ? 'After'
                  : 'During'
              }
            />
          ) : isWorkspace && user && ['auditor', 'admin'].includes(user.role) ? (
            <OfficialPhotoVerifyCard
              projectId={project.projectId}
              defaultLat={project.latitude}
              defaultLng={project.longitude}
              currentProgress={project.physicalProgress}
              defaultStage={
                project.status === 'Completed' || project.status === 'Pending Verification'
                  ? 'After'
                  : 'During'
              }
            />
          ) : null}

          {evidenceQuery.isLoading ? (
            <LoadingState label="Loading site captures..." />
          ) : evidenceQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(evidenceQuery.error)}
              onRetry={() => evidenceQuery.refetch()}
            />
          ) : (evidenceQuery.data || []).length === 0 ? (
            <EmptyState
              title="No site photographs linked to this project yet"
              description="Upload a work progress photograph above to record stage completion evidence."
            />
          ) : (
            <div className="space-y-6">
              {evidenceQuery.data.map((record) => (
                <SatelliteInspectorPanel
                  key={record._id}
                  record={record}
                  canReview={isWorkspace && (user?.role === 'auditor' || user?.role === 'admin')}
                  hideAiChecks={user?.role === 'official'}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-3">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Project Scope &amp; Description
              </h2>
              <p className="text-sm leading-relaxed text-slate-700">{project.description}</p>
            </section>

            <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Contractor &amp; Execution Metadata
              </h2>
              <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Contractor</dt>
                  <dd className="font-semibold text-[#044E31]">{project.contractorName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Registration Code</dt>
                  <dd className="font-mono text-xs text-[#044E31]">
                    {project.contractorDetails?.registrationNumber ||
                      project.contractor?.registrationNumber ||
                      'N/A'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Registered By</dt>
                  <dd className="text-[#044E31]">
                    {project.createdBy?.name || 'Department Official'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Assigned Auditor</dt>
                  <dd className="text-[#044E31]">
                    {project.assignedAuditor?.name || 'Not yet assigned'}
                  </dd>
                </div>
              </dl>

              {isWorkspace && user?.role === 'admin' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (selectedAuditorId) auditorMutation.mutate(selectedAuditorId);
                  }}
                  className="border-t border-slate-100 pt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <label htmlFor="assign-aud" className="block text-xs font-semibold text-[#044E31]">
                      Assign Active Auditor
                    </label>
                    <select
                      id="assign-aud"
                      value={selectedAuditorId}
                      onChange={(e) => setSelectedAuditorId(e.target.value)}
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select auditor...</option>
                      {(metaQuery.data?.auditors || []).map((aud) => (
                        <option key={aud._id} value={aud._id}>
                          {aud.name} ({aud.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!selectedAuditorId || auditorMutation.isPending}
                    className="rounded-[4px] bg-[#044E31] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5B40] disabled:opacity-50 cursor-pointer"
                  >
                    Assign Auditor
                  </button>
                </form>
              ) : null}
            </section>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-3">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Location &amp; Coordinates
              </h2>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">State / District</dt>
                  <dd className="font-medium text-[#044E31]">
                    {project.state} / {project.district}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Block / Gram Panchayat</dt>
                  <dd className="font-medium text-[#044E31]">
                    {project.block} / {project.gramPanchayat}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Village</dt>
                  <dd className="font-medium text-[#044E31]">{project.village}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Site Landmark</dt>
                  <dd className="text-right text-[#044E31]">{project.exactLocation}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Registered Coordinates</dt>
                  <dd className="font-mono text-xs text-[#059669]">
                    {project.latitude?.toFixed(4)}, {project.longitude?.toFixed(4)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-3">
              <h2 className="font-display text-base font-bold text-[#044E31]">Schedule Summary</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Start Date</dt>
                  <dd className="font-mono text-xs">{formatDate(project.startDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Expected Completion</dt>
                  <dd className="font-mono text-xs">{formatDate(project.expectedCompletionDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Actual Completion</dt>
                  <dd className="font-mono text-xs">
                    {formatDate(project.actualCompletionDate)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Planned Duration</dt>
                  <dd className="font-mono text-xs">{metrics.plannedDurationDays} days</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      ) : null}

      {activeTab === 'budget' ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs text-slate-500">Budget Utilization</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#044E31]">
                {metrics.budgetUtilizationPct}%
              </p>
              <p className="mt-1 text-xs text-slate-600">
                (Reported Expenditure / Sanctioned Budget) × 100
              </p>
            </div>
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs text-slate-500">Fund Release Utilization</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#059669]">
                {metrics.fundReleaseUtilizationPct}%
              </p>
              <p className="mt-1 text-xs text-slate-600">
                (Reported Expenditure / Funds Released) × 100
              </p>
            </div>
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <p className="font-mono text-xs text-slate-500">Remaining Sanctioned Balance</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#044E31]">
                {formatINR(metrics.remainingBudget)}
              </p>
              <p className="mt-1 text-xs text-slate-600">Sanctioned Budget − Reported Expenditure</p>
            </div>
          </div>

          {canEditBudget ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedback(null);
                  trancheMutation.mutate({
                    amount: Number(trancheForm.amount),
                    releaseDate: trancheForm.releaseDate,
                    referenceNumber: trancheForm.referenceNumber.trim(),
                    remarks: trancheForm.remarks.trim(),
                  });
                }}
                className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4"
              >
                <h2 className="font-display text-base font-bold text-[#044E31]">
                  Record Fund Release Tranche
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="tr-amt" className="block text-xs font-semibold text-[#044E31]">
                      Amount (INR)
                    </label>
                    <input
                      id="tr-amt"
                      type="number"
                      min="1"
                      required
                      value={trancheForm.amount}
                      onChange={(e) => setTrancheForm((f) => ({ ...f, amount: e.target.value }))}
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="tr-date" className="block text-xs font-semibold text-[#044E31]">
                      Release Date
                    </label>
                    <input
                      id="tr-date"
                      type="date"
                      required
                      value={trancheForm.releaseDate}
                      onChange={(e) =>
                        setTrancheForm((f) => ({ ...f, releaseDate: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="tr-ref" className="block text-xs font-semibold text-[#044E31]">
                    Sanction / Treasury Reference
                  </label>
                  <input
                    id="tr-ref"
                    type="text"
                    value={trancheForm.referenceNumber}
                    onChange={(e) =>
                      setTrancheForm((f) => ({ ...f, referenceNumber: e.target.value }))
                    }
                    placeholder="TRE-RJ-2026-089"
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="tr-rem" className="block text-xs font-semibold text-[#044E31]">
                    Remarks
                  </label>
                  <input
                    id="tr-rem"
                    type="text"
                    value={trancheForm.remarks}
                    onChange={(e) => setTrancheForm((f) => ({ ...f, remarks: e.target.value }))}
                    placeholder="Second stage release"
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trancheMutation.isPending}
                  className="rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
                >
                  {trancheMutation.isPending ? 'Recording...' : 'Record Fund Tranche'}
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedback(null);
                  const payload = { reason: budgetForm.reason.trim() };
                  if (budgetForm.sanctionedAmount !== '') {
                    payload.sanctionedAmount = Number(budgetForm.sanctionedAmount);
                  }
                  if (budgetForm.reportedExpenditure !== '') {
                    payload.reportedExpenditure = Number(budgetForm.reportedExpenditure);
                  }
                  budgetMutation.mutate(payload);
                }}
                className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4"
              >
                <h2 className="font-display text-base font-bold text-[#044E31]">
                  Update Budget / Reported Expenditure
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bg-sanc" className="block text-xs font-semibold text-[#044E31]">
                      Revised Sanctioned (INR)
                    </label>
                    <input
                      id="bg-sanc"
                      type="number"
                      min="0"
                      placeholder={String(project.sanctionedBudget)}
                      value={budgetForm.sanctionedAmount}
                      onChange={(e) =>
                        setBudgetForm((f) => ({ ...f, sanctionedAmount: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="bg-exp" className="block text-xs font-semibold text-[#044E31]">
                      Reported Expenditure (INR)
                    </label>
                    <input
                      id="bg-exp"
                      type="number"
                      min="0"
                      placeholder={String(project.reportedExpenditure)}
                      value={budgetForm.reportedExpenditure}
                      onChange={(e) =>
                        setBudgetForm((f) => ({ ...f, reportedExpenditure: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="bg-reason" className="block text-xs font-semibold text-[#044E31]">
                    Audit Reason for Revision
                  </label>
                  <input
                    id="bg-reason"
                    type="text"
                    required
                    value={budgetForm.reason}
                    onChange={(e) => setBudgetForm((f) => ({ ...f, reason: e.target.value }))}
                    placeholder="Bill RA-2 certified by engineering division"
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={budgetMutation.isPending}
                  className="rounded-[4px] bg-[#044E31] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5B40] disabled:opacity-60 cursor-pointer"
                >
                  {budgetMutation.isPending ? 'Updating...' : 'Save Financial Update'}
                </button>
              </form>
            </div>
          ) : null}

          <section className="border border-slate-200 bg-white rounded-[4px] overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Fund Release Tranche Ledger
              </h2>
            </div>
            {(budget?.tranches || []).length === 0 ? (
              <div className="p-5">
                <EmptyState title="No fund tranches recorded yet" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-mono">Tranche</th>
                      <th className="px-5 py-3 font-mono">Date</th>
                      <th className="px-5 py-3 font-mono">Amount</th>
                      <th className="px-5 py-3 font-mono">Reference</th>
                      <th className="px-5 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {budget.tranches.map((tr) => (
                      <tr key={tr._id}>
                        <td className="px-5 py-3 font-mono text-xs font-medium">
                          #{tr.trancheNumber}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-600">
                          {formatDate(tr.releaseDate)}
                        </td>
                        <td className="px-5 py-3 font-mono font-semibold text-[#044E31]">
                          {formatINR(tr.amount)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-600">
                          {tr.referenceNumber || 'N/A'}
                        </td>
                        <td className="px-5 py-3 text-slate-700">{tr.remarks || 'N/A'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === 'lifecycle' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {isWorkspace && user && user.role !== 'citizen' ? (
            <section className="lg:col-span-5 border border-slate-200 bg-white p-6 rounded-[4px] space-y-4 self-start">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Update Status Lifecycle
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Current state is <strong>{project.status}</strong>. Transitions are enforced by role:
                only auditors and administrators can approve submissions, mark projects Completed, or
                clear review flags.
              </p>

              {allowedNext.length === 0 ? (
                <div className="rounded-[4px] border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                  No status transitions are permitted for your role ({user.role}) from{' '}
                  <strong>{project.status}</strong>.
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFeedback(null);
                    statusMutation.mutate({
                      toStatus: statusForm.toStatus,
                      reason: statusForm.reason.trim(),
                      ...(statusForm.physicalProgress !== ''
                        ? { physicalProgress: Number(statusForm.physicalProgress) }
                        : {}),
                    });
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="st-next" className="block text-xs font-semibold text-[#044E31]">
                      Next Status
                    </label>
                    <select
                      id="st-next"
                      required
                      value={statusForm.toStatus}
                      onChange={(e) =>
                        setStatusForm((f) => ({ ...f, toStatus: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select transition...</option>
                      {allowedNext.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="st-prog" className="block text-xs font-semibold text-[#044E31]">
                      Physical Progress (%)
                    </label>
                    <input
                      id="st-prog"
                      type="number"
                      min="0"
                      max="100"
                      placeholder={String(project.physicalProgress)}
                      value={statusForm.physicalProgress}
                      onChange={(e) =>
                        setStatusForm((f) => ({ ...f, physicalProgress: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="st-reason" className="block text-xs font-semibold text-[#044E31]">
                      Mandatory Transition Reason
                    </label>
                    <textarea
                      id="st-reason"
                      rows={2}
                      required
                      value={statusForm.reason}
                      onChange={(e) => setStatusForm((f) => ({ ...f, reason: e.target.value }))}
                      placeholder="Document justification for audit trail..."
                      className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!statusForm.toStatus || statusMutation.isPending}
                    className="w-full rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                  >
                    {statusMutation.isPending ? 'Updating...' : 'Apply Status Transition'}
                  </button>
                </form>
              )}
            </section>
          ) : null}

          <section
            className={`${
              isWorkspace && user && user.role !== 'citizen' ? 'lg:col-span-7' : 'lg:col-span-12'
            } border border-slate-200 bg-white rounded-[4px] overflow-hidden`}
          >
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-bold text-[#044E31]">
                Chronological Lifecycle &amp; Audit Timeline
              </h2>
            </div>

            {timelineQuery.isLoading ? (
              <div className="p-5">
                <LoadingState label="Loading timeline..." />
              </div>
            ) : timelineEvents.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No timeline events recorded yet" />
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {timelineEvents.map((ev) => (
                  <div key={ev.id} className="p-5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#044E31]">{ev.title}</span>
                      <span className="font-mono text-xs text-slate-500">
                        {formatDate(ev.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{ev.description}</p>
                    <p className="font-mono text-xs text-slate-500">
                      Recorded by {ev.actor} ({ev.actorRole})
                      {ev.amount ? ` • ${formatINR(ev.amount)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
