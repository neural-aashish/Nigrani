import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CopyCheck,
  Crosshair,
  Loader2,
  ScanSearch,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AI_REQUEST_TIMEOUT_MS, api, getApiErrorMessage } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';

function resizeImageFileToDataUrl(file, maxEdge = 1280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.86),
          width: targetW,
          height: targetH,
        });
      };
      img.onerror = () => reject(new Error('Could not decode selected image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

async function urlToJpegDataUrl(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function OfficialPhotoVerifyCard({
  projectId: fixedProjectId = '',
  defaultLat = 26.8321,
  defaultLng = 76.0482,
  defaultStage = 'After',
  currentProgress = null,
  allowUpload,
  onVerified,
}) {
  const { user } = useAuth();
  const { tx } = useLanguage();
  const queryClient = useQueryClient();
  const canUploadRecord =
    typeof allowUpload === 'boolean'
      ? allowUpload
      : ['official', 'auditor', 'admin'].includes(user?.role);
  const canUpdateProgress = canUploadRecord && ['official', 'admin'].includes(user?.role);

  const [projectIdInput, setProjectIdInput] = useState(fixedProjectId || 'NGR-RJ-2026-0001');
  const [title, setTitle] = useState('Site Progress & Verification Photograph');
  const [stage, setStage] = useState(defaultStage);
  const [physicalProgress, setPhysicalProgress] = useState(
    currentProgress !== null && currentProgress !== undefined ? String(currentProgress) : ''
  );
  const [latitude, setLatitude] = useState(String(defaultLat ?? 26.8321));
  const [longitude, setLongitude] = useState(String(defaultLng ?? 76.0482));
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState(null);
  const [beforePreview, setBeforePreview] = useState(null);
  const [showDocFields, setShowDocFields] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    documentType: 'Measurement Book',
    referenceNumber: '',
  });
  const [fileError, setFileError] = useState('');
  const [aiReport, setAiReport] = useState(null);

  const projectsPickerQuery = useQuery({
    queryKey: ['verify-card-projects'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { limit: 50, sortBy: 'newest' } });
      return res.data?.data?.projects || [];
    },
    enabled: !fixedProjectId,
    staleTime: 30000,
  });

  const projectOptions = projectsPickerQuery.data || [];

  useEffect(() => {
    if (fixedProjectId || projectOptions.length === 0) return;
    const match = projectOptions.find((p) => p.projectId === projectIdInput) || projectOptions[0];
    if (!match) return;
    if (projectIdInput !== match.projectId) {
      setProjectIdInput(match.projectId);
    }
    if (match.latitude != null && match.longitude != null) {
      setLatitude(String(match.latitude));
      setLongitude(String(match.longitude));
    }
    if (physicalProgress === '' && match.physicalProgress != null) {
      setPhysicalProgress(String(match.physicalProgress));
    }
  }, [fixedProjectId, projectOptions]);

  function handleProjectSelectChange(nextId) {
    setProjectIdInput(nextId);
    const chosen = projectOptions.find((p) => p.projectId === nextId);
    if (chosen) {
      if (chosen.latitude != null) setLatitude(String(chosen.latitude));
      if (chosen.longitude != null) setLongitude(String(chosen.longitude));
      if (chosen.physicalProgress != null) setPhysicalProgress(String(chosen.physicalProgress));
    }
  }

  const verifyMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/evidence/verify-upload', payload, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data;
    },
    onSuccess: async (res) => {
      setAiReport({
        mode: 'uploaded',
        message: res.message,
        evidence: res.data?.evidence,
        report: res.data?.aiReport,
        updatedProgress: res.data?.updatedProgress,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['project-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['geo-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['project-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['project-timeline'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-progress-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
        queryClient.invalidateQueries({ queryKey: ['verify-card-projects'] }),
      ]);
      if (onVerified) onVerified(res.data?.evidence);
    },
    onError: (err) => {
      setFileError(getApiErrorMessage(err, 'Unable to upload photograph for AI screening.'));
    },
  });

  const checkDuplicateMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/evidence/check-duplicate', payload, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setAiReport({
        mode: 'precheck',
        message: res.message,
        evidence: null,
        report: res.data?.aiReport,
      });
    },
    onError: (err) => {
      setFileError(getApiErrorMessage(err, 'Unable to check photograph for duplicates.'));
    },
  });

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    setAiReport(null);
    try {
      const processed = await resizeImageFileToDataUrl(file);
      setPreview({
        dataUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
        name: file.name,
      });
    } catch (err) {
      setFileError(err.message);
    }
  }

  async function handleBeforeFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    setAiReport(null);
    try {
      const processed = await resizeImageFileToDataUrl(file);
      setBeforePreview({
        dataUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
        name: file.name,
      });
    } catch (err) {
      setFileError(err.message);
    }
  }

  async function handleLoadDuplicateSample() {
    setFileError('');
    setAiReport(null);
    try {
      const dataUrl = await urlToJpegDataUrl('/evidence/field-road-paving.jpg');
      setPreview({
        dataUrl,
        width: 1152,
        height: 864,
        name: 'field-road-paving.jpg (Reused Sample Photo)',
      });
      setTitle('Completed Site Photo — Reused Duplicate Check');
    } catch {
      setFileError('Unable to load sample duplicate image.');
    }
  }

  function handleUseBrowserGps() {
    if (!navigator.geolocation) {
      setFileError('Browser GPS unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
      },
      () => setFileError('Location permission denied or unavailable.')
    );
  }

  function handleDuplicatePrecheck() {
    setFileError('');
    if (!preview?.dataUrl) {
      setFileError(tx('Select or load a project photograph first.', 'पहले परियोजना की फ़ोटो चुनें।'));
      return;
    }
    checkDuplicateMutation.mutate({
      projectId: (fixedProjectId || projectIdInput).trim().toUpperCase(),
      imageDataUrl: preview.dataUrl,
      ...(beforePreview?.dataUrl ? { beforeImageDataUrl: beforePreview.dataUrl } : {}),
      latitude: Number(latitude),
      longitude: Number(longitude),
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFileError('');
    if (!canUploadRecord) {
      handleDuplicatePrecheck();
      return;
    }
    if (!preview?.dataUrl) {
      setFileError(tx('Select or load a project photograph first.', 'पहले परियोजना की फ़ोटो चुनें।'));
      return;
    }
    verifyMutation.mutate({
      projectId: (fixedProjectId || projectIdInput).trim().toUpperCase(),
      title: title.trim(),
      stage,
      ...(canUpdateProgress && physicalProgress !== ''
        ? { physicalProgress: Number(physicalProgress) }
        : {}),
      imageDataUrl: preview.dataUrl,
      ...(beforePreview?.dataUrl ? { beforeImageDataUrl: beforePreview.dataUrl } : {}),
      latitude: Number(latitude),
      longitude: Number(longitude),
      notes: notes.trim(),
      ...(showDocFields && docForm.title.trim()
        ? {
            supportingDocument: {
              title: docForm.title.trim(),
              documentType: docForm.documentType,
              referenceNumber: docForm.referenceNumber.trim(),
            },
          }
        : {}),
    });
  }

  const isBusy = verifyMutation.isPending || checkDuplicateMutation.isPending;

  const isDuplicate = Boolean(aiReport?.report?.duplicateMatchFound);

  return (
    <section className="border border-[#A7F3D0] bg-white rounded-[4px] overflow-hidden">
      <div className="border-b border-[#DCE7E0] bg-[#033624] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6EE7B7]">
            {tx('AI Authenticity & Duplicate Detector', 'AI प्रामाणिकता और डुप्लीकेट जांच')}
          </span>
          <h3 className="mt-1 font-display text-lg font-bold">
            {user?.role === 'admin'
              ? tx(
                  'Administrator Progress Photo Upload & AI Verification',
                  'प्रशासक प्रगति फ़ोटो अपलोड व AI सत्यापन'
                )
              : tx(
                  'Official Completion Photo Upload & Verification',
                  'कार्य पूर्ण होने पर सरकारी अधिकारी द्वारा फ़ोटो अपलोड व AI सत्यापन'
                )}
          </h3>
        </div>
        <button
          type="button"
          onClick={handleLoadDuplicateSample}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-500/50 bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-emerald-50 hover:bg-[#065F46] cursor-pointer"
        >
          <CopyCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tx('Load Sample to Test Duplicate AI', 'डुप्लीकेट जांच हेतु नमूना लोड करें')}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          {!fixedProjectId ? (
            <div>
              <label htmlFor="ai-up-pid" className="block text-xs font-semibold text-[#092218]">
                {tx('Select Project to Show Progress', 'प्रगति दिखाने हेतु परियोजना चुनें')}
              </label>
              {projectsPickerQuery.isLoading ? (
                <select
                  id="ai-up-pid"
                  disabled
                  value={projectIdInput}
                  onChange={() => {}}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-sm text-[#435A4F]"
                >
                  <option value={projectIdInput}>
                    {tx('Loading projects...', 'परियोजनाएं लोड हो रही हैं...')}
                  </option>
                </select>
              ) : projectOptions.length > 0 ? (
                <select
                  id="ai-up-pid"
                  value={projectIdInput}
                  onChange={(e) => handleProjectSelectChange(e.target.value)}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm text-[#092218]"
                >
                  {projectOptions.map((proj) => (
                    <option key={proj.projectId} value={proj.projectId}>
                      {proj.projectId} — {proj.name} ({proj.physicalProgress ?? 0}%)
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="ai-up-pid"
                  type="text"
                  required
                  value={projectIdInput}
                  onChange={(e) => setProjectIdInput(e.target.value.toUpperCase())}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
                />
              )}
            </div>
          ) : null}

          <div className={`grid gap-3 ${canUpdateProgress ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <div>
              <label htmlFor="ai-up-title" className="block text-xs font-semibold text-[#092218]">
                {tx('Inspection / Progress Title', 'निरीक्षण / प्रगति शीर्षक')}
              </label>
              <input
                id="ai-up-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ai-up-stage" className="block text-xs font-semibold text-[#092218]">
                {tx('Construction Stage', 'निर्माण चरण')}
              </label>
              <select
                id="ai-up-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
              >
                <option value="Before">{tx('Before (Baseline)', 'पूर्व (बेसलाइन)')}</option>
                <option value="During">{tx('During Execution', 'निर्माणाधीन')}</option>
                <option value="After">{tx('After (Completed Work)', 'पूर्ण कार्य के बाद')}</option>
              </select>
            </div>
            {canUpdateProgress ? (
              <div>
                <label htmlFor="ai-up-progress" className="block text-xs font-semibold text-[#092218]">
                  {tx('Reported Progress (%)', 'कार्य प्रगति (%)')}
                </label>
                <input
                  id="ai-up-progress"
                  type="number"
                  min={0}
                  max={100}
                  value={physicalProgress}
                  onChange={(e) => setPhysicalProgress(e.target.value)}
                  placeholder="0–100"
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
                />
              </div>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="ai-up-file"
              className="flex cursor-pointer flex-col items-center justify-center rounded-[4px] border-2 border-dashed border-[#A7F3D0] bg-[#F7FAF8] p-4 text-center hover:border-[#047857] transition-colors"
            >
              <UploadCloud className="h-6 w-6 text-[#047857]" aria-hidden="true" />
              <span className="mt-1.5 text-sm font-semibold text-[#092218]">
                {tx('Choose Completed Site Photograph (JPEG / PNG)', 'पूर्ण कार्य की साइट फ़ोटो चुनें (JPEG / PNG)')}
              </span>
              <span className="mt-0.5 text-xs text-[#435A4F]">
                {tx(
                  'Checked by OpenCV + 64-bit pHash + SHA-256 against every submitted project photo',
                  'सभी परियोजना फ़ोटो के विरुद्ध OpenCV, pHash और SHA-256 द्वारा जाँच की जाती है'
                )}
              </span>
              <input
                id="ai-up-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 items-end">
            <div>
              <label htmlFor="ai-up-lat" className="block text-xs font-semibold text-[#092218]">
                {tx('Latitude', 'अक्षांश')}
              </label>
              <input
                id="ai-up-lat"
                type="number"
                step="0.00001"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="ai-up-lng" className="block text-xs font-semibold text-[#092218]">
                {tx('Longitude', 'देशांतर')}
              </label>
              <input
                id="ai-up-lng"
                type="number"
                step="0.00001"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleUseBrowserGps}
              className="inline-flex items-center justify-center gap-1.5 rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-xs font-semibold text-[#047857] hover:bg-[#ECFDF5] cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tx('Device GPS', 'डिवाइस GPS')}</span>
            </button>
          </div>

          <div>
            <label htmlFor="ai-up-notes" className="block text-xs font-semibold text-[#092218]">
              {tx('Official Inspection Remarks (Optional)', 'अधिकारी टिप्पणी (वैकल्पिक)')}
            </label>
            <input
              id="ai-up-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tx('Final RCC road finishing & drainage inspection', 'अंतिम आरसीसी सड़क और नाली निर्माण निरीक्षण')}
              className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ai-before-file" className="text-xs font-semibold text-[#092218] cursor-pointer">
                {tx(
                  'Before Baseline Photo (Optional — auto-compares stored Before pass if omitted)',
                  'पूर्व बेसलाइन फ़ोटो (वैकल्पिक — न चुनने पर सहेजे गए पूर्व चित्र से स्वतः तुलना)'
                )}
              </label>
              {beforePreview ? (
                <button
                  type="button"
                  onClick={() => setBeforePreview(null)}
                  className="text-[11px] font-semibold text-[#B91C1C] cursor-pointer"
                >
                  {tx('Clear Baseline', 'हटाएं')}
                </button>
              ) : null}
            </div>
            <input
              id="ai-before-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBeforeFileSelect}
              className="block w-full text-xs text-[#435A4F]"
            />
            {canUploadRecord ? (
              <div className="pt-1 border-t border-[#DCE7E0]">
                <button
                  type="button"
                  onClick={() => setShowDocFields((v) => !v)}
                  className="text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                >
                  {showDocFields
                    ? tx('− Hide Stage 2 Supporting Document Fields', '− दस्तावेज़ फ़ील्ड छिपाएं')
                    : tx('+ Link Stage 2 Supporting Document (MB / Work Order / Bill)', '+ सहायक दस्तावेज़ (माप पुस्तिका / बिल) जोड़ें')}
                </button>
                {showDocFields ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={docForm.title}
                      onChange={(e) => setDocForm((d) => ({ ...d, title: e.target.value }))}
                      placeholder={tx('Document title', 'दस्तावेज़ शीर्षक')}
                      className="rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={docForm.documentType}
                      onChange={(e) => setDocForm((d) => ({ ...d, documentType: e.target.value }))}
                      className="rounded-[4px] border border-[#DCE7E0] bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="Measurement Book">Measurement Book</option>
                      <option value="Work Order">Work Order</option>
                      <option value="Completion Bill">Completion Bill</option>
                    </select>
                    <input
                      type="text"
                      value={docForm.referenceNumber}
                      onChange={(e) =>
                        setDocForm((d) => ({ ...d, referenceNumber: e.target.value }))
                      }
                      placeholder="Ref #MB-104"
                      className="rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {fileError ? (
            <div className="rounded-[4px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#991B1B]">
              {fileError}
            </div>
          ) : null}

          <div className={`grid gap-2.5 ${canUploadRecord ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            <button
              type="button"
              onClick={handleDuplicatePrecheck}
              disabled={isBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#047857] bg-[#ECFDF5] px-4 py-2.5 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5] disabled:opacity-60 cursor-pointer"
            >
              {checkDuplicateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {checkDuplicateMutation.isPending
                  ? tx('Checking Duplicate...', 'डुप्लीकेट जांच जारी...')
                  : tx('Check Duplicate Only', 'केवल डुप्लीकेट जांचें')}
              </span>
            </button>

            {canUploadRecord ? (
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] disabled:opacity-60 cursor-pointer"
              >
                {verifyMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {verifyMutation.isPending
                    ? tx('Uploading & Running AI...', 'अपलोड व AI जांच जारी...')
                    : tx('Upload & Verify with AI', 'फ़ोटो अपलोड व AI जांच करें')}
                </span>
              </button>
            ) : null}
          </div>

          {!canUploadRecord ? (
            <p className="text-[11px] text-[#435A4F]">
              {tx(
                'Citizens can verify whether any site image is unique or already used elsewhere. Official upload & persistence requires an Official, Auditor, or Admin sign-in.',
                'नागरिक जांच सकते हैं कि फ़ोटो अद्वितीय है या पहले अपलोड हो चुकी है। रिकॉर्ड सहेजने के लिए अधिकारी या ऑडिटर लॉगिन आवश्यक है।'
              )}
            </p>
          ) : null}
        </div>

        <div className="space-y-4">
          {preview ? (
            <div className="border border-[#DCE7E0] rounded-[4px] overflow-hidden bg-[#F7FAF8]">
              <img
                src={preview.dataUrl}
                width={preview.width}
                height={preview.height}
                alt={preview.name}
                className="w-full max-h-56 object-cover"
              />
              <div className="px-3 py-2 flex items-center justify-between text-xs font-mono text-[#435A4F]">
                <span className="truncate">{preview.name}</span>
                <span>
                  {preview.width}x{preview.height}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-48 flex-col items-center justify-center rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-6 text-center text-xs text-[#435A4F]">
              <p className="font-semibold text-[#092218]">
                {tx('Photo Preview & Live AI Screening Report', 'फ़ोटो पूर्वावलोकन और लाइव AI जांच रिपोर्ट')}
              </p>
              <p className="mt-1">
                {tx(
                  'Upload a photograph to check image sharpness, structural edges, EXIF GPS drift, SHA-256, and cross-project perceptual duplicates.',
                  'स्पष्टता, संरचना, GPS विचलन, SHA-256 और डुप्लीकेट फ़ोटो की जांच के लिए फ़ोटो चुनें।'
                )}
              </p>
            </div>
          )}

          {aiReport?.report ? (
            <div
              className={`rounded-[4px] border p-4 space-y-3 ${
                isDuplicate
                  ? 'border-red-300 bg-red-50'
                  : aiReport.report.verdict === 'Verified Match'
                    ? 'border-[#A7F3D0] bg-[#ECFDF5]'
                    : 'border-amber-300 bg-amber-50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isDuplicate ? (
                    <ShieldAlert className="h-5 w-5 text-[#B91C1C]" aria-hidden="true" />
                  ) : aiReport.report.verdict === 'Verified Match' ? (
                    <CheckCircle2 className="h-5 w-5 text-[#047857]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
                  )}
                  <span className="font-display text-sm font-bold text-[#092218]">
                    {aiReport.message}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      aiReport.mode === 'uploaded'
                        ? 'border-[#047857] bg-[#047857] text-white'
                        : 'border-[#DCE7E0] bg-white text-[#435A4F]'
                    }`}
                  >
                    {aiReport.mode === 'uploaded'
                      ? tx('SAVED TO RECORD', 'रिकॉर्ड में सहेजा गया')
                      : tx('PRE-CHECK ONLY', 'केवल पूर्व-जांच')}
                  </span>
                  <StatusBadge status={aiReport.report.verdict} />
                </div>
              </div>

              {isDuplicate && aiReport.report.duplicateMatch ? (
                <div className="rounded-[4px] border border-red-200 bg-white px-3 py-2 text-xs text-[#991B1B]">
                  <strong>{tx('Duplicate Source:', 'मूल डुप्लीकेट स्रोत:')}</strong>{' '}
                  <span className="font-mono">{aiReport.report.duplicateMatch.matchedProjectId}</span> ·{' '}
                  {aiReport.report.duplicateMatch.similarityPct}% {tx('similarity', 'समानता')}
                  {aiReport.report.duplicateMatch.matchedTitle
                    ? ` (${aiReport.report.duplicateMatch.matchedTitle})`
                    : ''}
                </div>
              ) : null}

              {aiReport.report.beforeAfterComparison?.baselineProvided ? (
                <div className="rounded-[4px] border border-[#A7F3D0] bg-white px-3 py-2 text-xs text-[#092218] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-[#047857]">
                      {tx('Before vs After AI Diff:', 'पूर्व बनाम बाद AI तुलना:')}
                    </strong>{' '}
                    <span>{aiReport.report.beforeAfterComparison.assessment}</span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#064E3B]">
                    {aiReport.report.beforeAfterComparison.structuralChangePct}%{' '}
                    {tx('visual change', 'दृश्य बदलाव')}
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-[4px] border border-black/10 bg-white p-2.5 font-mono text-xs">
                <div>
                  <span className="block text-[10px] text-[#435A4F]">{tx('AI Score', 'AI स्कोर')}</span>
                  <strong className="text-sm text-[#092218]">
                    {aiReport.report.authenticityScore}/100
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#435A4F]">{tx('Duplicate', 'डुप्लीकेट')}</span>
                  <strong className={isDuplicate ? 'text-sm text-[#B91C1C]' : 'text-sm text-[#047857]'}>
                    {isDuplicate ? tx('MATCH FOUND', 'पाया गया') : tx('Unique', 'अद्वितीय')}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#435A4F]">{tx('Sharpness', 'स्पष्टता')}</span>
                  <strong className="text-sm text-[#092218]">
                    {aiReport.report.metrics?.blurScore ?? '—'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#435A4F]">{tx('pHash', 'पर्सेप्चुअल हैश')}</span>
                  <strong className="text-[11px] text-[#092218] truncate block">
                    {aiReport.report.perceptualHash}
                  </strong>
                </div>
              </div>

              <ul className="space-y-1 text-xs text-[#092218]">
                {(aiReport.report.findings || []).map((f, idx) => (
                  <li key={idx}>• {f}</li>
                ))}
              </ul>

              <p className="font-mono text-[11px] text-[#435A4F]">
                Engine: {aiReport.report.engine} · SHA-256: {String(aiReport.report.sha256).slice(0, 20)}...
                {aiReport.evidence?.projectId
                  ? ` · Uploaded to ${aiReport.evidence.projectId} (${aiReport.evidence.auditorReview?.status || 'Unreviewed'})`
                  : ''}
              </p>
            </div>
          ) : null}
        </div>
      </form>
    </section>
  );
}
