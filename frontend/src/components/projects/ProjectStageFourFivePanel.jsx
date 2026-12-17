import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Flag,
  Gavel,
  Loader2,
  MessageSquareWarning,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';

const RISK_STYLE = {
  Critical: 'border-red-300 bg-red-50 text-[#991B1B]',
  High: 'border-amber-300 bg-amber-50 text-[#92400E]',
  Medium: 'border-emerald-300 bg-emerald-50 text-[#065F46]',
  Low: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
};

const COMPLAINT_CATEGORIES = [
  'Quality Defect',
  'Work Stalled / Not Started',
  'Overbilling / Fund Irregularity',
  'Duplicate / Fake Evidence',
  'Schedule Delay',
  'Safety / Access Issue',
];

export function ProjectStageFourFivePanel({
  project,
  complaints = [],
  auditActions = [],
  user = null,
  isWorkspace = false,
  onFeedback,
}) {
  const { tx } = useLanguage();
  const queryClient = useQueryClient();

  const risk = project.riskAssessment || {
    riskScore: 15,
    riskLevel: 'Low',
    needsInspection: false,
    rulesTriggeredCount: 0,
    rules: [],
    evidenceCount: 0,
    documentCount: project.supportingDocuments?.length || 0,
  };
  const metrics = project.metrics || {};

  // Stage 2 Document Capture state
  const [docForm, setDocForm] = useState({
    title: '',
    documentType: 'Measurement Book',
    referenceNumber: '',
    notes: '',
    fileName: '',
    mimeType: '',
    fileDataUrl: '',
  });

  // Stage 5 Auditor Action state
  const [actionForm, setActionForm] = useState({
    actionType: 'Clarification Requested',
    summary: '',
    details: '',
    flagProject: risk.needsInspection,
  });

  // Official Response / Auditor Resolve inline inputs
  const [responseDrafts, setResponseDrafts] = useState({});
  const [resolveDrafts, setResolveDrafts] = useState({});
  const [complaintResolveDrafts, setComplaintResolveDrafts] = useState({});

  // Citizen Complaint state
  const [complaintForm, setComplaintForm] = useState({
    citizenName: user?.name || '',
    category: COMPLAINT_CATEGORIES[0],
    description: '',
    locationNote: project.exactLocation || '',
  });

  const canCaptureDoc = isWorkspace && user && ['official', 'auditor', 'admin'].includes(user.role);
  const canAuditAct = isWorkspace && user && ['auditor', 'admin'].includes(user.role);
  const canOfficialRespond = isWorkspace && user && ['official', 'admin'].includes(user.role);

  async function refreshProjectData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['project-detail', project.projectId] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] }),
      queryClient.invalidateQueries({ queryKey: ['projects-list'] }),
    ]);
  }

  const addDocMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post(`/projects/${project.projectId}/documents`, payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setDocForm({
        title: '',
        documentType: 'Measurement Book',
        referenceNumber: '',
        notes: '',
        fileName: '',
        mimeType: '',
        fileDataUrl: '',
      });
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const createActionMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/audit-actions', payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setActionForm({
        actionType: 'Clarification Requested',
        summary: '',
        details: '',
        flagProject: false,
      });
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const respondMutation = useMutation({
    mutationFn: async ({ actionId, payload }) => {
      const res = await api.patch(`/audit-actions/${actionId}/respond`, payload);
      return res.data;
    },
    onSuccess: async (res) => {
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const resolveActionMutation = useMutation({
    mutationFn: async ({ actionId, payload }) => {
      const res = await api.patch(`/audit-actions/${actionId}/resolve`, payload);
      return res.data;
    },
    onSuccess: async (res) => {
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const submitComplaintMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/complaints', payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setComplaintForm((prev) => ({ ...prev, description: '' }));
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  const resolveComplaintMutation = useMutation({
    mutationFn: async ({ complaintId, payload }) => {
      const res = await api.patch(`/complaints/${complaintId}/resolve`, payload);
      return res.data;
    },
    onSuccess: async (res) => {
      if (onFeedback) onFeedback({ type: 'success', message: res.message });
      await refreshProjectData();
    },
    onError: (err) => {
      if (onFeedback) onFeedback({ type: 'error', message: getApiErrorMessage(err) });
    },
  });

  function handleDocFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      if (onFeedback) onFeedback({ type: 'error', message: 'Supporting file must be under 3.5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((prev) => ({
        ...prev,
        fileName: file.name,
        mimeType: file.type,
        fileDataUrl: String(reader.result || ''),
        title: prev.title || file.name.replace(/\.[^.]+$/, ''),
      }));
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-6">
      {/* STAGE 4: RISK INTELLIGENCE ENGINE & FINANCIAL RULES */}
      <section className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-[#DCE7E0] bg-[#033624] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#6EE7B7]">
              {tx('Stage 4 · Financial & Evidence Risk Engine', 'चरण 4 · वित्तीय व साक्ष्य जोखिम विश्लेषण')}
            </span>
            <h2 className="mt-1 font-display text-lg font-bold">
              {tx(
                'Automated Budget Variance & Ground Evidence Risk Score',
                'बजट व्यय, प्रगति और जमीनी साक्ष्य का स्वचालित जोखिम स्कोर'
              )}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-[4px] border border-emerald-600/60 bg-[#064E3B] px-3.5 py-2 text-right">
              <span className="block font-mono text-[10px] text-[#6EE7B7]">
                {tx('PROJECT RISK SCORE', 'परियोजना जोखिम स्कोर')}
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">
                {risk.riskScore}
                <span className="text-xs font-normal text-emerald-200">/100</span>
              </span>
            </div>
            <span
              className={`rounded-[4px] border px-3 py-1 font-mono text-xs font-bold ${
                RISK_STYLE[risk.riskLevel] || RISK_STYLE.Low
              }`}
            >
              {risk.riskLevel.toUpperCase()} RISK
            </span>
          </div>
        </div>

        <div className="p-5 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-4 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#092218]">
                {tx('Approved Budget vs Reported Spend vs Progress', 'बजट, व्यय व भौतिक प्रगति तुलना')}
              </h3>
              <div>
                <div className="flex justify-between text-xs font-mono text-[#435A4F] mb-1">
                  <span>{tx('Reported Expenditure', 'रिपोर्ट किया गया व्यय')}</span>
                  <span className="font-semibold text-[#092218]">
                    {formatINR(project.reportedExpenditure)} ({metrics.budgetUtilizationPct ?? 0}%)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-200 rounded-[2px] overflow-hidden">
                  <div
                    className={`h-full ${
                      (metrics.expenditureProgressGapPct ?? 0) >= 25 ? 'bg-amber-500' : 'bg-[#047857]'
                    }`}
                    style={{ width: `${Math.min(100, metrics.budgetUtilizationPct ?? 0)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-mono text-[#435A4F] mb-1">
                  <span>{tx('Verified Physical Progress', 'सत्यापित भौतिक प्रगति')}</span>
                  <span className="font-semibold text-[#047857]">{project.physicalProgress ?? 0}%</span>
                </div>
                <div className="h-2.5 w-full bg-slate-200 rounded-[2px] overflow-hidden">
                  <div
                    className="h-full bg-[#10B981]"
                    style={{ width: `${Math.min(100, project.physicalProgress ?? 0)}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE7E0] font-mono text-[11px]">
                <div>
                  <span className="block text-[#435A4F]">{tx('Approved', 'स्वीकृत')}</span>
                  <strong className="text-[#092218]">{formatINR(project.sanctionedBudget)}</strong>
                </div>
                <div>
                  <span className="block text-[#435A4F]">{tx('Photos / Docs', 'फ़ोटो / दस्तावेज़')}</span>
                  <strong className="text-[#092218]">
                    {risk.evidenceCount} / {project.supportingDocuments?.length || 0}
                  </strong>
                </div>
                <div>
                  <span className="block text-[#435A4F]">{tx('Inspection', 'निरीक्षण')}</span>
                  <strong className={risk.needsInspection ? 'text-[#B91C1C]' : 'text-[#047857]'}>
                    {risk.needsInspection ? tx('Priority Queue', 'प्राथमिकता जांच') : tx('Normal', 'सामान्य')}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#092218]">
              {tx('Triggered Risk & Anomaly Rules', 'सक्रिय जोखिम व विसंगति नियम')} ({risk.rules?.length || 0})
            </h3>
            {!risk.rules || risk.rules.length === 0 ? (
              <div className="rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-4 flex items-center gap-2.5 text-sm text-[#064E3B]">
                <CheckCircle2 className="h-4 w-4 text-[#047857] shrink-0" aria-hidden="true" />
                <span>
                  {tx(
                    'All financial, metadata, and ground evidence rules passed with zero high-risk anomalies.',
                    'सभी वित्तीय, मेटाडेटा और जमीनी साक्ष्य नियम बिना किसी गंभीर विसंगति के पास हो गए।'
                  )}
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {risk.rules.map((rule) => (
                  <div
                    key={rule.code}
                    className={`rounded-[4px] border p-3.5 flex items-start justify-between gap-3 ${
                      rule.severity === 'Critical'
                        ? 'border-red-200 bg-red-50'
                        : rule.severity === 'High'
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-[#DCE7E0] bg-[#F7FAF8]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#092218]">
                          {rule.category}
                        </span>
                        <span className="font-mono text-[10px] rounded-[3px] border border-black/15 bg-white px-1.5 py-0.5 text-[#435A4F]">
                          {rule.code}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#092218]">{rule.message}</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#B45309] shrink-0">
                      +{rule.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* STAGE 2: SUPPORTING FIELD DOCUMENTS LEDGER */}
      <section className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
        <div className="border-b border-[#DCE7E0] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] text-[#047857]">
              {tx('Stage 2 · Geo-Stamped Supporting Documents', 'चरण 2 · सहायक दस्तावेज़ व बिल')}
            </span>
            <h2 className="font-display text-base font-bold text-[#092218]">
              {tx('Work Orders, Measurement Books & Utilization Bills', 'कार्य आदेश, माप पुस्तिका व उपयोगिता बिल')}
            </h2>
          </div>
          <span className="font-mono text-xs text-[#435A4F]">
            {(project.supportingDocuments || []).length} {tx('documents archived', 'दस्तावेज़ दर्ज')}
          </span>
        </div>

        <div className="p-5 grid gap-6 lg:grid-cols-12">
          <div className={canCaptureDoc ? 'lg:col-span-7' : 'lg:col-span-12'}>
            {(project.supportingDocuments || []).length === 0 ? (
              <div className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-4 text-xs text-[#435A4F]">
                {tx(
                  'No supporting field documents uploaded yet for this project.',
                  'इस परियोजना के लिए अभी तक कोई सहायक दस्तावेज़ अपलोड नहीं हुआ है।'
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#DCE7E0] border border-[#DCE7E0] rounded-[4px]">
                {project.supportingDocuments.map((doc, idx) => (
                  <div key={doc._id || idx} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                        <span className="text-sm font-semibold text-[#092218]">{doc.title}</span>
                      </div>
                      <p className="font-mono text-[11px] text-[#435A4F]">
                        {doc.documentType}
                        {doc.referenceNumber ? ` · Ref: ${doc.referenceNumber}` : ''}
                        {doc.uploadedAt ? ` · ${formatDate(doc.uploadedAt)}` : ''}
                        {doc.latitude != null && doc.longitude != null
                          ? ` · ${Number(doc.latitude).toFixed(4)}°N, ${Number(doc.longitude).toFixed(4)}°E`
                          : ''}
                      </p>
                      {doc.notes ? <p className="text-xs text-[#435A4F]">{doc.notes}</p> : null}
                    </div>
                    {doc.fileDataUrl || doc.url ? (
                      <a
                        href={doc.fileDataUrl || doc.url}
                        download={doc.fileName || undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-[4px] border border-[#DCE7E0] px-2.5 py-1 text-xs font-semibold text-[#047857] hover:bg-[#ECFDF5]"
                      >
                        {tx('View File', 'दस्तावेज़ देखें')}
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          {canCaptureDoc ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addDocMutation.mutate({
                  title: docForm.title.trim(),
                  documentType: docForm.documentType,
                  referenceNumber: docForm.referenceNumber.trim(),
                  notes: docForm.notes.trim(),
                  fileName: docForm.fileName,
                  mimeType: docForm.mimeType,
                  fileDataUrl: docForm.fileDataUrl,
                  latitude: project.latitude,
                  longitude: project.longitude,
                });
              }}
              className="lg:col-span-5 rounded-[4px] border border-[#A7F3D0] bg-[#F7FAF8] p-4 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-[#092218]">
                {tx('Upload Supporting Document (Stage 2)', 'सहायक दस्तावेज़ अपलोड करें')}
              </h3>
              <div>
                <label htmlFor="doc-title" className="block text-xs font-semibold text-[#092218]">
                  {tx('Document Title', 'दस्तावेज़ का नाम')}
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  minLength={3}
                  value={docForm.title}
                  onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={tx('MB Page 42 — CC Road Running Bill', 'माप पुस्तिका पृष्ठ 42 — रनिंग बिल')}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="doc-type" className="block text-xs font-semibold text-[#092218]">
                    {tx('Document Type', 'दस्तावेज़ प्रकार')}
                  </label>
                  <select
                    id="doc-type"
                    value={docForm.documentType}
                    onChange={(e) => setDocForm((f) => ({ ...f, documentType: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="Measurement Book">Measurement Book</option>
                    <option value="Work Order">Work Order</option>
                    <option value="Utilization Certificate">Utilization Certificate</option>
                    <option value="Completion Certificate">Completion Certificate</option>
                    <option value="Quality Lab Report">Quality Lab Report</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="doc-ref" className="block text-xs font-semibold text-[#092218]">
                    {tx('Reference No.', 'संदर्भ संख्या')}
                  </label>
                  <input
                    id="doc-ref"
                    type="text"
                    value={docForm.referenceNumber}
                    onChange={(e) => setDocForm((f) => ({ ...f, referenceNumber: e.target.value }))}
                    placeholder="MB-2026-441"
                    className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="doc-file" className="block text-xs font-semibold text-[#092218]">
                  {tx('Attach Scan (Optional PDF / Image)', 'स्कैन संलग्न करें (वैकल्पिक)')}
                </label>
                <input
                  id="doc-file"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleDocFileChange}
                  className="mt-1 block w-full text-xs text-[#435A4F]"
                />
              </div>
              <button
                type="submit"
                disabled={addDocMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
              >
                {addDocMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{tx('Capture Document with GPS & Time', 'GPS व समय के साथ दस्तावेज़ सहेजें')}</span>
              </button>
            </form>
          ) : null}
        </div>
      </section>

      {/* STAGE 5: ACCOUNTABILITY — AUDITOR ACTIONS / CLARIFICATIONS & CITIZEN COMPLAINTS */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* AUDITOR ACTIONS & CLARIFICATION THREADS */}
        <section className="lg:col-span-6 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden flex flex-col">
          <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between gap-2 bg-[#F7FAF8]">
            <div>
              <span className="font-mono text-[11px] text-[#047857]">
                {tx('Stage 5 · Auditor Investigation & Clarifications', 'चरण 5 · ऑडिटर जांच व स्पष्टीकरण')}
              </span>
              <h2 className="font-display text-base font-bold text-[#092218]">
                {tx('Findings, Clarification Requests & Corrective Orders', 'निष्कर्ष, स्पष्टीकरण मांग व सुधारात्मक आदेश')}
              </h2>
            </div>
            <Gavel className="h-4 w-4 text-[#047857]" aria-hidden="true" />
          </div>

          <div className="p-5 space-y-5 flex-1">
            {canAuditAct ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createActionMutation.mutate({
                    projectId: project.projectId,
                    actionType: actionForm.actionType,
                    summary: actionForm.summary.trim(),
                    details: actionForm.details.trim(),
                    flagProject: actionForm.flagProject,
                  });
                }}
                className="rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="act-type" className="block text-xs font-semibold text-[#092218]">
                      {tx('Auditor Action Type', 'ऑडिटर कार्रवाई प्रकार')}
                    </label>
                    <select
                      id="act-type"
                      value={actionForm.actionType}
                      onChange={(e) => setActionForm((f) => ({ ...f, actionType: e.target.value }))}
                      className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-2 text-xs font-semibold"
                    >
                      <option value="Clarification Requested">Request Official Clarification</option>
                      <option value="Flagged for Investigation">Flag Project for Investigation</option>
                      <option value="Finding Recorded">Record Audit Finding</option>
                      <option value="Corrective Order">Issue Corrective Order</option>
                      <option value="Cleared After Review">Clear After Verification</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="act-summary" className="block text-xs font-semibold text-[#092218]">
                      {tx('Subject / Headline', 'संक्षिप्त विषय')}
                    </label>
                    <input
                      id="act-summary"
                      type="text"
                      required
                      minLength={4}
                      value={actionForm.summary}
                      onChange={(e) => setActionForm((f) => ({ ...f, summary: e.target.value }))}
                      placeholder={tx('Explain 82% spend vs 38% site progress', '82% व्यय बनाम 38% प्रगति पर स्पष्टीकरण')}
                      className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="act-details" className="block text-xs font-semibold text-[#092218]">
                    {tx('Detailed Findings / Clarification Notice', 'विस्तृत विवरण / नोटिस')}
                  </label>
                  <textarea
                    id="act-details"
                    rows={2}
                    required
                    minLength={8}
                    value={actionForm.details}
                    onChange={(e) => setActionForm((f) => ({ ...f, details: e.target.value }))}
                    placeholder={tx(
                      'Submit running bill MB measurement sheets and fresh GPS-tagged photographs before further payment release.',
                      'आगे भुगतान से पहले माप पुस्तिका व नई GPS फ़ोटो प्रस्तुत करें।'
                    )}
                    className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#092218] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={actionForm.flagProject}
                      onChange={(e) =>
                        setActionForm((f) => ({ ...f, flagProject: e.target.checked }))
                      }
                      className="accent-[#047857]"
                    />
                    <span>{tx('Escalate project status to Flagged for Review', 'परियोजना को समीक्षा हेतु फ्लैग करें')}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={createActionMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tx('Record Auditor Action', 'कार्रवाई दर्ज करें')}</span>
                  </button>
                </div>
              </form>
            ) : null}

            {auditActions.length === 0 ? (
              <p className="text-xs text-[#435A4F]">
                {tx(
                  'No auditor investigation findings or clarification requests recorded on this project yet.',
                  'इस परियोजना पर अभी तक कोई ऑडिटर निष्कर्ष या स्पष्टीकरण मांग दर्ज नहीं है।'
                )}
              </p>
            ) : (
              <div className="space-y-3">
                {auditActions.map((act) => (
                  <article
                    key={act._id || act.actionId}
                    className="rounded-[4px] border border-[#DCE7E0] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#047857]">
                        {act.actionId} · {act.actionType}
                      </span>
                      <StatusBadge status={act.status} />
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#092218]">{act.summary}</h4>
                    <p className="text-xs text-[#435A4F] leading-relaxed">{act.details}</p>
                    <p className="font-mono text-[11px] text-[#435A4F]">
                      {tx('Issued by', 'जारीकर्ता')}: {act.requestedByName} · Risk at issue:{' '}
                      {act.riskScoreSnapshot}/100 · {formatDate(act.createdAt)}
                    </p>

                    {act.officialResponse ? (
                      <div className="rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs space-y-1">
                        <strong className="text-[#064E3B]">
                          {tx('Official Clarification Response:', 'अधिकारी का स्पष्टीकरण:')}
                        </strong>
                        <p className="text-[#092218]">{act.officialResponse}</p>
                        {act.officialDocumentRef ? (
                          <p className="font-mono text-[11px] text-[#047857]">
                            Doc Ref: {act.officialDocumentRef}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {act.resolutionOutcome ? (
                      <div className="rounded-[4px] border border-slate-200 bg-[#F7FAF8] p-2.5 text-xs text-[#092218]">
                        <strong>{tx('Final Audit Resolution:', 'अंतिम समाधान:')}</strong>{' '}
                        {act.resolutionOutcome}
                      </div>
                    ) : null}

                    {canOfficialRespond &&
                    ['Open', 'Awaiting Official Response'].includes(act.status) ? (
                      <div className="pt-2 border-t border-[#DCE7E0] space-y-2">
                        <input
                          type="text"
                          value={responseDrafts[act.actionId]?.text || ''}
                          onChange={(e) =>
                            setResponseDrafts((prev) => ({
                              ...prev,
                              [act.actionId]: { ...prev[act.actionId], text: e.target.value },
                            }))
                          }
                          placeholder={tx(
                            'Enter official clarification & corrective response...',
                            'अधिकारी स्पष्टीकरण व सुधारात्मक उत्तर दर्ज करें...'
                          )}
                          className="w-full rounded-[4px] border border-[#DCE7E0] px-3 py-1.5 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={responseDrafts[act.actionId]?.docRef || ''}
                            onChange={(e) =>
                              setResponseDrafts((prev) => ({
                                ...prev,
                                [act.actionId]: { ...prev[act.actionId], docRef: e.target.value },
                              }))
                            }
                            placeholder={tx('Doc Ref (e.g. MB-402)', 'दस्तावेज़ संदर्भ')}
                            className="flex-1 rounded-[4px] border border-[#DCE7E0] px-2.5 py-1.5 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              respondMutation.mutate({
                                actionId: act.actionId,
                                payload: {
                                  officialResponse: responseDrafts[act.actionId]?.text || '',
                                  officialDocumentRef: responseDrafts[act.actionId]?.docRef || '',
                                },
                              })
                            }
                            className="rounded-[4px] bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                          >
                            {tx('Submit Clarification', 'स्पष्टीकरण भेजें')}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {canAuditAct && act.status !== 'Resolved' ? (
                      <div className="pt-2 border-t border-[#DCE7E0] flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={resolveDrafts[act.actionId] || ''}
                          onChange={(e) =>
                            setResolveDrafts((prev) => ({ ...prev, [act.actionId]: e.target.value }))
                          }
                          placeholder={tx('Resolution remarks to close action...', 'निष्कर्ष समाधान टिप्पणी...')}
                          className="flex-1 rounded-[4px] border border-[#DCE7E0] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            resolveActionMutation.mutate({
                              actionId: act.actionId,
                              payload: {
                                resolutionOutcome:
                                  resolveDrafts[act.actionId]?.trim() ||
                                  'Verified clarification and logged resolution.',
                              },
                            })
                          }
                          className="rounded-[4px] border border-[#047857] bg-white px-3 py-1.5 text-xs font-semibold text-[#047857] hover:bg-[#ECFDF5] cursor-pointer"
                        >
                          {tx('Mark Resolved', 'समाधान पूर्ण करें')}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* CITIZEN COMPLAINT & GRIEVANCE TRACKER */}
        <section className="lg:col-span-6 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden flex flex-col">
          <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between gap-2 bg-[#F7FAF8]">
            <div>
              <span className="font-mono text-[11px] text-[#047857]">
                {tx('Stage 5 · Citizen Voice & Public Grievances', 'चरण 5 · नागरिक शिकायत व सार्वजनिक रिपोर्ट')}
              </span>
              <h2 className="font-display text-base font-bold text-[#092218]">
                {tx('Submit & Track Public Works Complaints', 'जनता की शिकायत दर्ज करें व स्थिति देखें')}
              </h2>
            </div>
            <MessageSquareWarning className="h-4 w-4 text-[#047857]" aria-hidden="true" />
          </div>

          <div className="p-5 space-y-5 flex-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitComplaintMutation.mutate({
                  projectId: project.projectId,
                  citizenName: complaintForm.citizenName.trim() || user?.name || 'Citizen Reporter',
                  category: complaintForm.category,
                  description: complaintForm.description.trim(),
                  locationNote: complaintForm.locationNote.trim(),
                  latitude: project.latitude,
                  longitude: project.longitude,
                });
              }}
              className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cmp-name" className="block text-xs font-semibold text-[#092218]">
                    {tx('Reporter Name', 'शिकायतकर्ता का नाम')}
                  </label>
                  <input
                    id="cmp-name"
                    type="text"
                    required
                    minLength={2}
                    value={complaintForm.citizenName}
                    onChange={(e) =>
                      setComplaintForm((f) => ({ ...f, citizenName: e.target.value }))
                    }
                    placeholder={tx('e.g. Ramesh Verma', 'जैसे रमेश वर्मा')}
                    className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cmp-cat" className="block text-xs font-semibold text-[#092218]">
                    {tx('Issue Category', 'समस्या श्रेणी')}
                  </label>
                  <select
                    id="cmp-cat"
                    value={complaintForm.category}
                    onChange={(e) => setComplaintForm((f) => ({ ...f, category: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    {COMPLAINT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="cmp-desc" className="block text-xs font-semibold text-[#092218]">
                  {tx('Describe Observed Ground Issue', 'जमीनी समस्या का विवरण')}
                </label>
                <textarea
                  id="cmp-desc"
                  rows={2}
                  required
                  minLength={10}
                  value={complaintForm.description}
                  onChange={(e) =>
                    setComplaintForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder={tx(
                    'e.g. Tank columns stopped at plinth level while 82% bill was cleared.',
                    'जैसे टैंक निर्माण पिलर पर ही रुका है जबकि 82% राशि खर्च दिखाई गई है।'
                  )}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitComplaintMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tx('Submit Citizen Complaint for Audit', 'ऑडिट जांच हेतु शिकायत दर्ज करें')}</span>
              </button>
            </form>

            {complaints.length === 0 ? (
              <p className="text-xs text-[#435A4F]">
                {tx(
                  'No citizen grievances reported on this public work yet.',
                  'इस परियोजना पर अभी कोई नागरिक शिकायत दर्ज नहीं हुई है।'
                )}
              </p>
            ) : (
              <div className="space-y-3">
                {complaints.map((cmp) => (
                  <article
                    key={cmp._id || cmp.complaintId}
                    className="rounded-[4px] border border-[#DCE7E0] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#092218]">
                        {cmp.complaintId} · {cmp.category}
                      </span>
                      <StatusBadge status={cmp.status} />
                    </div>
                    <p className="text-xs text-[#092218] leading-relaxed">{cmp.description}</p>
                    <p className="font-mono text-[11px] text-[#435A4F]">
                      {tx('Filed by', 'शिकायतकर्ता')}: {cmp.citizenName} · {formatDate(cmp.createdAt)}
                    </p>

                    {cmp.resolutionNote ? (
                      <div className="rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-2.5 text-xs text-[#064E3B]">
                        <strong>{tx('Auditor Action:', 'ऑडिटर कार्रवाई:')}</strong> {cmp.resolutionNote}
                      </div>
                    ) : null}

                    {canAuditAct && !['Action Taken', 'Dismissed'].includes(cmp.status) ? (
                      <div className="pt-2 border-t border-[#DCE7E0] flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={complaintResolveDrafts[cmp.complaintId] || ''}
                          onChange={(e) =>
                            setComplaintResolveDrafts((prev) => ({
                              ...prev,
                              [cmp.complaintId]: e.target.value,
                            }))
                          }
                          placeholder={tx('Investigation finding / action note...', 'जांच टिप्पणी दर्ज करें...')}
                          className="flex-1 rounded-[4px] border border-[#DCE7E0] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            resolveComplaintMutation.mutate({
                              complaintId: cmp.complaintId,
                              payload: {
                                status: 'Action Taken',
                                resolutionNote:
                                  complaintResolveDrafts[cmp.complaintId]?.trim() ||
                                  'Verified on site inspection; corrective notice issued.',
                              },
                            })
                          }
                          className="rounded-[4px] bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                        >
                          {tx('Mark Action Taken', 'कार्रवाई पूर्ण')}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
