import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { AI_REQUEST_TIMEOUT_MS, api, getApiErrorMessage } from '../../lib/api';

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

/**
 * Progress upload & tracking form for the Official console (no AI/duplicate checker controls).
 */
export function OfficialProgressUploadCard({
  projectId: fixedProjectId = '',
  defaultLat = 26.8321,
  defaultLng = 76.0482,
  defaultStage = 'During',
  currentProgress = null,
  onSaved,
}) {
  const { tx } = useLanguage();
  const queryClient = useQueryClient();

  const [projectIdInput, setProjectIdInput] = useState(fixedProjectId || 'NGR-RJ-2026-0001');
  const [title, setTitle] = useState('Construction Milestone Progress Photo');
  const [stage, setStage] = useState(defaultStage);
  const [physicalProgress, setPhysicalProgress] = useState(
    currentProgress !== null && currentProgress !== undefined ? String(currentProgress) : '50'
  );
  const [latitude, setLatitude] = useState(String(defaultLat ?? 26.8321));
  const [longitude, setLongitude] = useState(String(defaultLng ?? 76.0482));
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState(null);
  const [showDocFields, setShowDocFields] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    documentType: 'Measurement Book',
    referenceNumber: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(null);

  const projectsPickerQuery = useQuery({
    queryKey: ['official-progress-projects'],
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
    if (match.physicalProgress != null) {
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

  const saveProgressMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/evidence/verify-upload', payload, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data;
    },
    onSuccess: async (res, variables) => {
      setSavedNotice({
        projectId: variables.projectId,
        stage: variables.stage,
        progress: res.data?.updatedProgress ?? variables.physicalProgress,
        title: variables.title,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['project-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['geo-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['project-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['project-timeline'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['official-progress-evidence'] }),
        queryClient.invalidateQueries({ queryKey: ['official-progress-projects'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      if (onSaved) onSaved(res.data?.evidence, res.data?.updatedProgress);
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err, 'Unable to upload progress update and photograph.'));
    },
  });

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setSavedNotice(null);
    try {
      const processed = await resizeImageFileToDataUrl(file);
      setPreview({
        dataUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
        name: file.name,
      });
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  function handleUseBrowserGps() {
    if (!navigator.geolocation) {
      setErrorMsg('Browser GPS unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
      },
      () => setErrorMsg('Location permission denied or unavailable.')
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(null);
    if (!preview?.dataUrl) {
      setErrorMsg(tx('Please choose a site progress photograph first.', 'कृपया पहले साइट प्रगति फ़ोटो चुनें।'));
      return;
    }
    saveProgressMutation.mutate({
      projectId: (fixedProjectId || projectIdInput).trim().toUpperCase(),
      title: title.trim(),
      stage,
      physicalProgress: Number(physicalProgress),
      imageDataUrl: preview.dataUrl,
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

  const numericProgress = Math.min(100, Math.max(0, Number(physicalProgress) || 0));

  return (
    <section className="border border-[#A7F3D0] bg-white rounded-[4px] overflow-hidden">
      <div className="border-b border-[#DCE7E0] bg-[#033624] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6EE7B7]">
            {tx('Official Progress Tracker', 'सरकारी अधिकारी प्रगति ट्रैकर')}
          </span>
          <h3 className="mt-1 font-display text-lg font-bold">
            {tx(
              'Upload Work Progress & Site Photograph',
              'साइट फ़ोटो के साथ कार्य प्रगति अपलोड करें'
            )}
          </h3>
        </div>
        <div className="rounded-[4px] border border-emerald-700 bg-[#064E3B] px-3 py-1.5 font-mono text-xs text-emerald-100">
          {tx('Progress:', 'प्रगति:')} <strong className="text-white">{numericProgress}%</strong>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          {!fixedProjectId ? (
            <div>
              <label htmlFor="off-up-pid" className="block text-xs font-semibold text-[#092218]">
                {tx('Select Project to Track Progress', 'प्रगति दर्ज करने हेतु परियोजना चुनें')}
              </label>
              {projectsPickerQuery.isLoading ? (
                <select
                  id="off-up-pid"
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
                  id="off-up-pid"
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
                  id="off-up-pid"
                  type="text"
                  required
                  value={projectIdInput}
                  onChange={(e) => setProjectIdInput(e.target.value.toUpperCase())}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
                />
              )}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="off-up-title" className="block text-xs font-semibold text-[#092218]">
                {tx('Milestone / Progress Title', 'कार्य प्रगति शीर्षक')}
              </label>
              <input
                id="off-up-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="off-up-stage" className="block text-xs font-semibold text-[#092218]">
                {tx('Construction Stage', 'निर्माण चरण')}
              </label>
              <select
                id="off-up-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
              >
                <option value="Before">{tx('Before (Baseline)', 'पूर्व (बेसलाइन)')}</option>
                <option value="During">{tx('During Execution', 'निर्माणाधीन')}</option>
                <option value="After">{tx('After (Completed Work)', 'पूर्ण कार्य के बाद')}</option>
              </select>
            </div>
          </div>

          <div className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="off-up-progress" className="text-xs font-semibold text-[#092218]">
                {tx('Work Completion Progress (%)', 'कार्य पूर्ण प्रगति (%)')}
              </label>
              <input
                id="off-up-progress"
                type="number"
                min={0}
                max={100}
                required
                value={physicalProgress}
                onChange={(e) => setPhysicalProgress(e.target.value)}
                className="w-20 rounded-[4px] border border-[#DCE7E0] bg-white px-2.5 py-1 text-right font-mono text-sm font-semibold text-[#047857]"
              />
            </div>
            <input
              aria-label="Work progress percentage slider"
              type="range"
              min={0}
              max={100}
              value={numericProgress}
              onChange={(e) => setPhysicalProgress(e.target.value)}
              className="w-full accent-[#047857] cursor-pointer"
            />
          </div>

          <div>
            <label
              htmlFor="off-up-file"
              className="flex cursor-pointer flex-col items-center justify-center rounded-[4px] border-2 border-dashed border-[#A7F3D0] bg-[#F7FAF8] p-4 text-center hover:border-[#047857] transition-colors"
            >
              <UploadCloud className="h-6 w-6 text-[#047857]" aria-hidden="true" />
              <span className="mt-1.5 text-sm font-semibold text-[#092218]">
                {tx('Choose Site Progress Photograph (JPEG / PNG)', 'साइट प्रगति फ़ोटो चुनें (JPEG / PNG)')}
              </span>
              <span className="mt-0.5 text-xs text-[#435A4F]">
                {tx(
                  'Recorded chronologically against project GPS & physical progress log',
                  'परियोजना जीपीएस और कार्य प्रगति लॉग के साथ सहेजा जाता है'
                )}
              </span>
              <input
                id="off-up-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 items-end">
            <div>
              <label htmlFor="off-up-lat" className="block text-xs font-semibold text-[#092218]">
                {tx('Latitude', 'अक्षांश')}
              </label>
              <input
                id="off-up-lat"
                type="number"
                step="0.00001"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="off-up-lng" className="block text-xs font-semibold text-[#092218]">
                {tx('Longitude', 'देशांतर')}
              </label>
              <input
                id="off-up-lng"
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
            <label htmlFor="off-up-notes" className="block text-xs font-semibold text-[#092218]">
              {tx('Field Progress Remarks (Optional)', 'कार्य प्रगति टिप्पणी (वैकल्पिक)')}
            </label>
            <input
              id="off-up-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tx(
                'Boundary wall masonry completed up to lintel level',
                'दीवार चिनाई लिंटल स्तर तक पूर्ण हुई'
              )}
              className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
          </div>

          <div className="pt-1 border-t border-[#DCE7E0]">
            <button
              type="button"
              onClick={() => setShowDocFields((v) => !v)}
              className="text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
            >
              {showDocFields
                ? tx('− Hide Supporting Document Fields', '− दस्तावेज़ फ़ील्ड छिपाएं')
                : tx('+ Attach Supporting Document (MB / Work Order / Bill)', '+ सहायक दस्तावेज़ (माप पुस्तिका / बिल) जोड़ें')}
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

          {errorMsg ? (
            <div className="rounded-[4px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#991B1B]">
              {errorMsg}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={saveProgressMutation.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] disabled:opacity-60 cursor-pointer"
          >
            {saveProgressMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {saveProgressMutation.isPending
                ? tx('Saving Progress & Photograph...', 'प्रगति और फ़ोटो सहेजी जा रही है...')
                : tx('Save Progress Update with Photo', 'फ़ोटो सहित कार्य प्रगति सहेजें')}
            </span>
          </button>
        </div>

        <div className="space-y-4">
          {preview ? (
            <div className="border border-[#DCE7E0] rounded-[4px] overflow-hidden bg-[#F7FAF8]">
              <img
                src={preview.dataUrl}
                width={preview.width}
                height={preview.height}
                alt={preview.name}
                className="w-full max-h-64 object-cover"
              />
              <div className="px-3 py-2 flex items-center justify-between text-xs font-mono text-[#435A4F]">
                <span className="truncate">{preview.name}</span>
                <span>
                  {preview.width}x{preview.height}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-56 flex-col items-center justify-center rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-6 text-center text-xs text-[#435A4F]">
              <Camera className="h-8 w-8 text-[#047857]/70 mb-2" aria-hidden="true" />
              <p className="font-semibold text-[#092218]">
                {tx('Site Photograph Preview & Progress Tracker', 'साइट फ़ोटो पूर्वावलोकन व प्रगति ट्रैकर')}
              </p>
              <p className="mt-1">
                {tx(
                  'Upload a progress photograph to update project completion percentage and maintain chronological ground records.',
                  'कार्य प्रगति प्रतिशत अद्यतन करने और जमीनी रिकॉर्ड सहेजने के लिए फ़ोटो चुनें।'
                )}
              </p>
            </div>
          )}

          {savedNotice ? (
            <div
              role="status"
              className="rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-[#064E3B] font-display text-sm font-bold">
                <CheckCircle2 className="h-5 w-5 text-[#047857] shrink-0" aria-hidden="true" />
                <span>
                  {tx(
                    `Progress updated to ${savedNotice.progress}% for ${savedNotice.projectId}`,
                    `${savedNotice.projectId} की प्रगति ${savedNotice.progress}% तक सहेजी गई`
                  )}
                </span>
              </div>
              <p className="text-xs text-[#064E3B]">
                {tx(
                  `Recorded ${savedNotice.stage} stage photograph (${savedNotice.title}) in chronological project history.`,
                  `${savedNotice.stage} चरण फ़ोटो (${savedNotice.title}) परियोजना इतिहास में दर्ज की गई।`
                )}
              </p>
              <div className="h-2 w-full bg-[#DCE7E0] rounded-[2px] overflow-hidden">
                <div
                  className="h-full bg-[#047857]"
                  style={{ width: `${Math.min(100, Math.max(0, Number(savedNotice.progress) || 0))}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </form>
    </section>
  );
}
