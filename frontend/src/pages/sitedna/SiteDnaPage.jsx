import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  Fingerprint,
  HelpCircle,
  Loader2,
  MapPin,
  Radar,
  ScanSearch,
  ShieldCheck,
  Upload,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';

function formatShortDateTime(iso) {
  if (!iso) return 'Not recorded';
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function fileToResizedDataUrl(file, maxW = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxW / Math.max(1, img.width));
        const w = Math.max(64, Math.round(img.width * scale));
        const h = Math.max(64, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function extractFramesFromVideoFile(file, frameCount = 5) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    const cleanup = () => URL.revokeObjectURL(url);

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not decode video file in browser.'));
    };

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0.2 ? video.duration : 2;
      const frames = [];
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 440 / Math.max(1, video.videoWidth || 440));
      canvas.width = Math.max(160, Math.round((video.videoWidth || 440) * scale));
      canvas.height = Math.max(120, Math.round((video.videoHeight || 330) * scale));
      const ctx = canvas.getContext('2d');

      const seekTo = (t) =>
        new Promise((res) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            res();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = Math.min(duration - 0.05, Math.max(0.05, t));
        });

      try {
        for (let i = 0; i < frameCount; i += 1) {
          const t = (duration * (i + 0.5)) / frameCount;
          await seekTo(t);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL('image/jpeg', 0.82));
        }
        cleanup();
        resolve({ frames, durationSec: Math.round(duration * 10) / 10 });
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = url;
  });
}

function ReliabilityPill({ status }) {
  const map = {
    'Verified Progression': 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
    High: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
    Moderate: 'border-[#D1FAE5] bg-[#eff0ea] text-[#064E3B]',
    'Baseline Ready': 'border-[#D1FAE5] bg-[#ECFDF5] text-[#064E3B]',
    Uncertain: 'border-[#DCE7E0] bg-[#eff0ea] text-[#435A4F]',
    'Discrepancy Flagged': 'border-red-200 bg-red-50 text-[#991B1B]',
    'Needs Review': 'border-red-200 bg-red-50 text-[#991B1B]',
  };
  const dot =
    status === 'Discrepancy Flagged' || status === 'Needs Review'
      ? 'bg-red-500'
      : status === 'Uncertain'
        ? 'bg-amber-500'
        : 'bg-[#059669]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
        map[status] || 'border-[#D1FAE5] bg-[#eff0ea] text-[#064E3B]'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

function SiteGeoFenceMap({ project, inspections }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = L.map(containerRef.current, {
      center: [project.latitude, project.longitude],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    osmLayer.addTo(map);

    const group = L.featureGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || typeof project?.latitude !== 'number' || typeof project?.longitude !== 'number') {
      return undefined;
    }

    group.clearLayers();
    map.setView([project.latitude, project.longitude], 16, { animate: false });

    L.circle([project.latitude, project.longitude], {
      radius: 100,
      color: '#047857',
      weight: 2,
      fillColor: '#34D399',
      fillOpacity: 0.16,
    }).addTo(group);

    L.circleMarker([project.latitude, project.longitude], {
      radius: 7,
      color: '#033624',
      weight: 2,
      fillColor: '#047857',
      fillOpacity: 1,
    })
      .bindPopup(`<strong>${project.projectId}</strong><br/>Baseline Site Center (100 m geofence)`)
      .addTo(group);

    (inspections || []).forEach((ins) => {
      const lat = ins?.capture?.latitude;
      const lng = ins?.capture?.longitude;
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      const needsReview = ins?.aiReport?.evidenceReliability === 'Needs Review';
      L.circleMarker([lat, lng], {
        radius: 5,
        color: needsReview ? '#DC2626' : '#059669',
        weight: 2,
        fillColor: needsReview ? '#FCA5A5' : '#34D399',
        fillOpacity: 0.9,
      })
        .bindPopup(`${ins.inspectionLabel} (${ins.reportedProgress}%) · Drift ${ins.capture?.gpsDriftMeters ?? 0} m`)
        .addTo(group);
    });

    return undefined;
  }, [project?.projectId, project?.latitude, project?.longitude, inspections]);

  return <div ref={containerRef} className="h-64 w-full relative z-0 bg-[#E6F4EC]" />;
}

function ProgressVsVisualChart({ series = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!series.length) return null;

  const w = 520;
  const h = 210;
  const padL = 38;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const xAt = (idx) => (series.length === 1 ? padL + innerW / 2 : padL + (idx / (series.length - 1)) * innerW);
  const yAt = (val) => padT + innerH - (Math.max(0, Math.min(100, Number(val) || 0)) / 100) * innerH;

  const reportedPath = series
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xAt(idx).toFixed(1)} ${yAt(pt.reportedProgress).toFixed(1)}`)
    .join(' ');
  const visualPath = series
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xAt(idx).toFixed(1)} ${yAt(pt.observedVisualIndex).toFixed(1)}`)
    .join(' ');

  const activePoint = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#033624]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#033624]" />
            Reported Completion %
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#047857]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            Observed Visual Index
          </span>
        </div>
        {activePoint ? (
          <span className="font-mono text-[11px] text-[#435A4F]">
            {activePoint.label}: Reported {activePoint.reportedProgress}% vs Visual {activePoint.observedVisualIndex}%
          </span>
        ) : null}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-52 overflow-visible"
        role="img"
        aria-label="Reported Completion versus Observed Visual Change Index chart"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="#D1FAE5"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-[#435A4F] text-[10px] font-mono">
                {tick}%
              </text>
            </g>
          );
        })}

        {series.length > 1 ? (
          <>
            <path d={reportedPath} fill="none" stroke="#033624" strokeWidth="2.5" strokeLinecap="round" />
            <path
              d={visualPath}
              fill="none"
              stroke="#059669"
              strokeWidth="2.5"
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
          </>
        ) : null}

        {series.map((pt, idx) => {
          const cx = xAt(idx);
          const cyRep = yAt(pt.reportedProgress);
          const cyVis = yAt(pt.observedVisualIndex);
          const shortLabel = pt.label?.replace(/\s*Inspection$/i, '') || `Check ${idx + 1}`;
          return (
            <g
              key={pt.label || idx}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cyRep} r="4.5" fill="#033624" stroke="#eff0ea" strokeWidth="1.5" />
              <circle cx={cx} cy={cyVis} r="4.5" fill="#059669" stroke="#eff0ea" strokeWidth="1.5" />
              <text x={cx} y={h - 10} textAnchor="middle" className="fill-[#435A4F] text-[10px] font-sans">
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function SiteDnaPage() {
  const { user } = useAuth();
  const { tx } = useLanguage();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProjectId = searchParams.get('projectId') || 'NGR-RJ-2026-0003';

  const canCapture = ['official', 'auditor', 'admin'].includes(user?.role);
  const canReview = ['auditor', 'admin'].includes(user?.role);

  const [showBaselineForm, setShowBaselineForm] = useState(false);
  const [baselineImage, setBaselineImage] = useState('');
  const [landmarkHintInput, setLandmarkHintInput] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Active Proof Capture state
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [inspectionLabel, setInspectionLabel] = useState('');
  const [stage, setStage] = useState('During');
  const [reportedProgress, setReportedProgress] = useState(75);
  const [capturedFrames, setCapturedFrames] = useState([]);
  const [captureMode, setCaptureMode] = useState('live_camera');
  const [captureDurationSec, setCaptureDurationSec] = useState(5);
  const [claimedLat, setClaimedLat] = useState('');
  const [claimedLng, setClaimedLng] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [countdownSec, setCountdownSec] = useState(0);
  const [cameraError, setCameraError] = useState('');
  const [panBetaDelta, setPanBetaDelta] = useState(null);
  const [selectedComparisonIdx, setSelectedComparisonIdx] = useState(0);
  const [reviewNotes, setReviewNotes] = useState({});

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const overviewQuery = useQuery({
    queryKey: ['site-dna-overview'],
    queryFn: async () => {
      const res = await api.get('/site-dna');
      return res.data?.data?.projects || [];
    },
  });

  const dossierQuery = useQuery({
    queryKey: ['site-dna-project', selectedProjectId],
    queryFn: async () => {
      const res = await api.get(`/site-dna/project/${encodeURIComponent(selectedProjectId)}`);
      return res.data?.data;
    },
    enabled: Boolean(selectedProjectId),
  });

  useEffect(() => {
    const proj = dossierQuery.data?.project;
    if (proj) {
      setClaimedLat(String(proj.latitude));
      setClaimedLng(String(proj.longitude));
      setSelectedComparisonIdx(Math.max(0, (dossierQuery.data?.changeIntelligence?.comparisons?.length || 1) - 1));
    }
  }, [dossierQuery.data?.project?.projectId]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const baselineMutation = useMutation({
    mutationFn: async () => {
      const hints = landmarkHintInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.post(`/site-dna/project/${selectedProjectId}/baseline`, {
        imagesBase64: [baselineImage],
        landmarksHint: hints,
        latitude: claimedLat ? Number(claimedLat) : undefined,
        longitude: claimedLng ? Number(claimedLng) : undefined,
      });
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message || 'SiteDNA baseline registered.' });
      setShowBaselineForm(false);
      setBaselineImage('');
      setLandmarkHintInput('');
      await queryClient.invalidateQueries({ queryKey: ['site-dna-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['site-dna-project', selectedProjectId] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const challengeMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/site-dna/project/${selectedProjectId}/challenge`, {});
      return res.data?.data?.challenge;
    },
    onSuccess: (challenge) => {
      setActiveChallenge(challenge);
      setCameraError('');
      setFeedback({
        type: 'success',
        message: `Challenge ${challenge.challengeId} ready: ${challenge.promptText}`,
      });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const submitInspectionMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/site-dna/project/${selectedProjectId}/inspections`, {
        inspectionLabel: inspectionLabel.trim() || `Field Inspection (${reportedProgress}%)`,
        stage,
        reportedProgress: Number(reportedProgress),
        challengeId: activeChallenge?.challengeId || '',
        promptText: activeChallenge?.promptText || '',
        panDirection: activeChallenge?.panDirection || 'left_to_right',
        targetLandmark: activeChallenge?.targetLandmark || '',
        framesBase64: capturedFrames,
        claimedLat: claimedLat ? Number(claimedLat) : undefined,
        claimedLng: claimedLng ? Number(claimedLng) : undefined,
        durationSec: captureDurationSec,
        deviceSensors: {
          userAgent: navigator.userAgent.slice(0, 180),
          hasOrientationSensor: panBetaDelta !== null,
          panBetaDeltaDeg: panBetaDelta,
          captureMode,
        },
      });
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      setCapturedFrames([]);
      setInspectionLabel('');
      await queryClient.invalidateQueries({ queryKey: ['site-dna-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['site-dna-project', selectedProjectId] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ inspectionId, status, note }) => {
      const res = await api.patch(`/site-dna/inspections/${inspectionId}/review`, { status, note });
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      await queryClient.invalidateQueries({ queryKey: ['site-dna-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['site-dna-project', selectedProjectId] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  function captureBrowserGps() {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable; enter site coordinates manually.');
      return;
    }
    setGpsStatus('Acquiring GPS lock…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setClaimedLat(pos.coords.latitude.toFixed(6));
        setClaimedLng(pos.coords.longitude.toFixed(6));
        setGpsStatus(`GPS locked (±${Math.round(pos.coords.accuracy || 12)} m)`);
      },
      () => {
        setGpsStatus('Location permission denied; retaining registered site coordinate.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }

  async function startFiveSecondLivePanCapture() {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera API unavailable on this browser; upload a 5-second video clip or site photos below.');
      return;
    }

    let minGamma = null;
    let maxGamma = null;
    const onOrient = (evt) => {
      if (typeof evt.gamma === 'number') {
        minGamma = minGamma === null ? evt.gamma : Math.min(minGamma, evt.gamma);
        maxGamma = maxGamma === null ? evt.gamma : Math.max(maxGamma, evt.gamma);
      }
    };
    window.addEventListener('deviceorientation', onOrient);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      captureBrowserGps();
      const sampled = [];
      const canvas = document.createElement('canvas');
      canvas.width = 420;
      canvas.height = 315;
      const ctx = canvas.getContext('2d');

      for (let sec = 5; sec >= 1; sec -= 1) {
        setCountdownSec(sec);
        await new Promise((r) => setTimeout(r, 950));
        if (videoRef.current && videoRef.current.readyState >= 2) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          sampled.push(canvas.toDataURL('image/jpeg', 0.82));
        }
      }

      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
      setCountdownSec(0);
      window.removeEventListener('deviceorientation', onOrient);

      if (minGamma !== null && maxGamma !== null) {
        setPanBetaDelta(Math.round(Math.abs(maxGamma - minGamma) * 10) / 10);
      }
      if (sampled.length > 0) {
        setCapturedFrames(sampled);
        setCaptureMode('live_camera');
        setCaptureDurationSec(5);
      }
    } catch {
      window.removeEventListener('deviceorientation', onOrient);
      setCameraActive(false);
      setCountdownSec(0);
      setCameraError(
        'Camera access blocked or no webcam attached. Upload a 5-second site video (.mp4/.webm) or inspection images below.'
      );
    }
  }

  async function handleVideoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    try {
      const { frames, durationSec } = await extractFramesFromVideoFile(file, 5);
      setCapturedFrames(frames);
      setCaptureMode('uploaded_video');
      setCaptureDurationSec(durationSec);
      setFeedback({
        type: 'success',
        message: `Extracted ${frames.length} chronological keyframes from ${file.name} (${durationSec}s).`,
      });
    } catch (err) {
      setCameraError(err.message);
    }
  }

  async function handlePhotoBurstUpload(e) {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (files.length === 0) return;
    try {
      const encoded = await Promise.all(files.map((f) => fileToResizedDataUrl(f, 440)));
      setCapturedFrames(encoded);
      setCaptureMode('photo_sequence');
      setCaptureDurationSec(5);
      setFeedback({
        type: 'success',
        message: `Loaded ${encoded.length} inspection frames ready for ORB Scene Match & Change Detection.`,
      });
    } catch (err) {
      setCameraError(err.message);
    }
  }

  const projectsOverview = overviewQuery.data || [];
  const dossier = dossierQuery.data;
  const project = dossier?.project;
  const baseline = dossier?.baseline;
  const inspections = dossier?.inspections || [];
  const comparisons = dossier?.changeIntelligence?.comparisons || [];
  const activeComparison = comparisons[selectedComparisonIdx] || comparisons[0] || null;
  const summary = dossier?.summary;

  return (
    <div className="space-y-6 animate-settle">
      {/* Header & Project Selector */}
      <header className="border border-emerald-950 surface-sidebar-emerald text-white p-6 rounded-2xl flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between shadow-[0_18px_42px_-24px_rgba(3,54,36,0.45)]">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#6EE7B7]">
            <Fingerprint className="h-4 w-4" aria-hidden="true" />
            <span>Nigrani SiteDNA · OpenCV ORB + Longitudinal Change Intelligence</span>
          </div>
          <h1 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-white">
            {tx('Infrastructure Site Visual Biometrics & Active Proof', 'परियोजना साइटडीएनए व सक्रिय प्रमाण जांच')}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/80">
            Registers each site&apos;s surrounding landmarks, road geometry, and boundaries as a visual
            baseline, enforces guided 5-second pan captures, and measures longitudinal construction change.
          </p>
        </div>

        <div className="w-full lg:w-80 space-y-2">
          <label htmlFor="sitedna-project-select" className="block font-mono text-xs text-[#A7F3D0]">
            Select Monitored Site
          </label>
          <select
            id="sitedna-project-select"
            value={selectedProjectId}
            onChange={(e) => setSearchParams({ projectId: e.target.value })}
            className="block w-full rounded-xl border border-emerald-600/70 bg-[#064E3B] px-3.5 py-2.5 text-sm font-medium text-white focus:border-[#6EE7B7] focus:outline-none"
          >
            {projectsOverview.length === 0 ? (
              <option value={selectedProjectId}>{selectedProjectId}</option>
            ) : (
              projectsOverview.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectId} · {p.name}
                </option>
              ))
            )}
          </select>
          {summary ? (
            <div className="flex items-center justify-between text-xs text-emerald-100/80 pt-1">
              <span>{summary.inspectionsCount} inspections logged</span>
              <ReliabilityPill status={summary.overallReliability} />
            </div>
          ) : null}
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {dossierQuery.isLoading ? (
        <LoadingState label="Computing SiteDNA ORB fingerprint & longitudinal CV change report..." />
      ) : dossierQuery.isError ? (
        <ErrorState
          title="Could not load SiteDNA dossier"
          message={getApiErrorMessage(dossierQuery.error)}
          onRetry={() => dossierQuery.refetch()}
        />
      ) : !dossier || !project ? (
        <EmptyState title="Select a project to inspect SiteDNA" />
      ) : (
        <>
          {/* BENTO ROW 1: SiteDNA Baseline Identity + Leaflet GeoFence Map */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Baseline Card */}
            <section className="bento-rise bento-delay-1 card-lift lg:col-span-6 rounded-2xl border border-[#D1FAE5] bg-white overflow-hidden flex flex-col justify-between">
              <div className="border-b border-[#D1FAE5] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#047857]">
                    {baseline ? baseline.siteDnaId : 'Baseline Unregistered'} · v{baseline?.version || 1}
                  </span>
                  <h2 className="font-editorial text-xl font-semibold text-[#033624]">
                    {project.name}
                  </h2>
                  <p className="text-xs text-[#435A4F]">
                    {project.village}, {project.gramPanchayat} · {project.district}
                  </p>
                </div>

                {canCapture ? (
                  <button
                    type="button"
                    onClick={() => setShowBaselineForm((v) => !v)}
                    className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors cursor-pointer"
                  >
                    {baseline ? 'Recalibrate Baseline' : 'Register SiteDNA Baseline'}
                  </button>
                ) : null}
              </div>

              {showBaselineForm && canCapture ? (
                <div className="border-b border-[#D1FAE5] bg-[#ECFDF5]/60 p-5 space-y-3">
                  <label htmlFor="baseline-file" className="block text-xs font-semibold text-[#033624]">
                    Upload Site Baseline Photograph (Surrounding landmarks & boundary view)
                  </label>
                  <input
                    id="baseline-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setBaselineImage(await fileToResizedDataUrl(f, 440));
                    }}
                    className="block w-full text-xs text-[#435A4F]"
                  />
                  <label htmlFor="baseline-landmarks" className="block text-xs font-semibold text-[#033624]">
                    Fixed Landmark Features (comma-separated)
                  </label>
                  <input
                    id="baseline-landmarks"
                    type="text"
                    value={landmarkHintInput}
                    onChange={(e) => setLandmarkHintInput(e.target.value)}
                    placeholder="East school wall, canal bend, transformer pole"
                    className="block w-full rounded-xl border border-[#D1FAE5] bg-white px-3 py-2 text-xs text-[#092218]"
                  />
                  <button
                    type="button"
                    disabled={!baselineImage || baselineMutation.isPending}
                    onClick={() => baselineMutation.mutate()}
                    className="inline-flex items-center gap-2 rounded-full surface-emerald-pill px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                  >
                    {baselineMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    <span>Generate OpenCV ORB Fingerprint</span>
                  </button>
                </div>
              ) : null}

              {baseline ? (
                <div className="p-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-[200px_1fr] items-start">
                    <div className="overflow-hidden rounded-xl border border-[#D1FAE5] bg-[#033624]">
                      <img
                        src={baseline.baselineImages?.[0]?.imageUrl}
                        width={400}
                        height={300}
                        alt={`${project.name} SiteDNA Baseline`}
                        className="h-36 w-full object-cover"
                      />
                    </div>
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
                          <span className="text-[#435A4F] block">ORB Keypoints</span>
                          <span className="font-mono text-sm sm:text-base font-bold text-[#033624] whitespace-nowrap">
                            {baseline.orbKeypointsCount} features
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
                          <span className="text-[#435A4F] block">Edge Geometry</span>
                          <span className="font-mono text-sm sm:text-base font-bold text-[#047857] whitespace-nowrap">
                            {baseline.baselineMetrics?.linearGeometryCount || 0} lines
                          </span>
                        </div>
                      </div>
                      <p className="font-mono text-[11px] text-[#435A4F] break-all">
                        SHA-256: {baseline.sha256?.slice(0, 24)}… · pHash: {baseline.perceptualHash}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#E6F4EC]">
                    <p className="text-xs font-semibold text-[#033624]">
                      Registered Environmental &amp; Structural Anchors
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(baseline.landmarkFeatures || []).map((cue) => (
                        <span
                          key={cue}
                          className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5]/80 px-3 py-1 text-xs text-[#064E3B]"
                        >
                          {cue}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6">
                  <EmptyState
                    title="No SiteDNA visual baseline yet"
                    description="Register initial site photographs to lock the ORB landmark fingerprint for future comparisons."
                  />
                </div>
              )}
            </section>

            {/* Right: Interactive Leaflet Location & Geofence Card */}
            <section className="bento-rise bento-delay-2 card-lift lg:col-span-6 rounded-2xl border border-[#D1FAE5] bg-white overflow-hidden flex flex-col justify-between">
              <div className="border-b border-[#D1FAE5] px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#047857]">Geofence &amp; Location Lock</span>
                  <h2 className="font-editorial text-xl font-semibold text-[#033624]">
                    {project.latitude?.toFixed(4)}° N, {project.longitude?.toFixed(4)}° E
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                    summary.locationConsistent
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                      : 'border-red-200 bg-red-50 text-[#991B1B]'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Max drift: {summary.maxGpsDriftMeters} m (100 m radius)</span>
                </span>
              </div>

              <div className="h-64 w-full relative z-0">
                <SiteGeoFenceMap project={project} inspections={inspections} />
              </div>
            </section>
          </div>

          {/* ACTIVE PROOF CAPTURE CHALLENGE PANEL */}
          {canCapture ? (
            <section className="bento-rise bento-delay-3 rounded-2xl border border-[#A7F3D0] surface-emerald-frost p-6 space-y-5 shadow-[0_14px_34px_-22px_rgba(3,54,36,0.18)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#047857]">
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span>Active Proof Capture · Live 5-Second Challenge Protocol</span>
                  </div>
                  <h2 className="mt-1 font-editorial text-xl sm:text-2xl font-semibold text-[#033624]">
                    Prevent static photo reuse with live pan &amp; landmark challenges
                  </h2>
                  <p className="mt-1 text-sm text-[#435A4F]">
                    Generate a randomized instruction challenge, capture a 5-second left-to-right camera sweep
                    (or upload site video/burst frames), and verify against SiteDNA ORB landmarks.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={challengeMutation.isPending}
                  onClick={() => challengeMutation.mutate()}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full surface-emerald-pill px-5 py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {challengeMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Radar className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  )}
                  <span>Generate Capture Challenge</span>
                </button>
              </div>

              {activeChallenge ? (
                <div className="rounded-2xl border border-[#047857]/40 bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#047857]">
                      ACTIVE CHALLENGE {activeChallenge.challengeId} · {project.name}
                    </span>
                    <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-0.5 text-xs font-medium text-[#064E3B]">
                      {activeChallenge.durationSec}s Sweep Required
                    </span>
                  </div>
                  <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs text-[#092218]">
                    {activeChallenge.steps.map((step, i) => (
                      <li key={step} className="rounded-xl border border-[#E6F4EC] bg-[#ECFDF5]/40 p-3">
                        <span className="font-mono font-bold text-[#047857] block mb-1">0{i + 1}</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}

              <div className="grid gap-5 lg:grid-cols-12">
                {/* Camera & Upload Zone */}
                <div className="lg:col-span-6 space-y-3 rounded-2xl border border-[#D1FAE5] bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={cameraActive}
                      onClick={startFiveSecondLivePanCapture}
                      className="inline-flex items-center gap-2 rounded-full bg-[#033624] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
                      <span>{cameraActive ? `Recording (${countdownSec}s left)…` : 'Start 5s Live Camera Pan'}</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload 5s Video (.mp4/.webm)</span>
                      <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
                    </label>

                    <label className="inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-white px-4 py-2 text-xs font-semibold text-[#092218] hover:bg-[#ECFDF5] cursor-pointer">
                      <span>Upload Multi-Frame Burst</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoBurstUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {cameraError ? (
                    <p className="text-xs text-[#92400E] bg-[#eff0ea] border border-[#DCE7E0] rounded-xl px-3 py-2">
                      {cameraError}
                    </p>
                  ) : null}

                  <div className="relative rounded-xl border border-[#D1FAE5] bg-[#033624] overflow-hidden aspect-[16/9] flex items-center justify-center">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                    />
                    {!cameraActive && capturedFrames.length > 0 ? (
                      <div className="grid grid-cols-3 gap-1.5 p-2 w-full h-full bg-[#033624]">
                        {capturedFrames.slice(0, 6).map((frameUrl, idx) => (
                          <img
                            key={`cap-${idx}`}
                            src={frameUrl}
                            alt={`Sampled keyframe ${idx + 1}`}
                            className="h-full w-full rounded object-cover border border-emerald-700/50"
                          />
                        ))}
                      </div>
                    ) : !cameraActive ? (
                      <p className="text-xs text-emerald-100/80 px-4 text-center">
                        Camera standby. Start a 5-second live sweep or upload site video / sequential burst images.
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Inspection Telemetry & Submit */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitInspectionMutation.mutate();
                  }}
                  className="lg:col-span-6 rounded-2xl border border-[#D1FAE5] bg-white p-5 space-y-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="sdna-label" className="block text-xs font-semibold text-[#033624]">
                        Inspection Milestone Label
                      </label>
                      <input
                        id="sdna-label"
                        type="text"
                        required
                        value={inspectionLabel}
                        onChange={(e) => setInspectionLabel(e.target.value)}
                        placeholder="April Structural Inspection"
                        className="mt-1 block w-full rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-sm text-[#092218]"
                      />
                    </div>
                    <div>
                      <label htmlFor="sdna-progress" className="block text-xs font-semibold text-[#033624]">
                        Reported Completion ({reportedProgress}%)
                      </label>
                      <input
                        id="sdna-progress"
                        type="range"
                        min={0}
                        max={100}
                        value={reportedProgress}
                        onChange={(e) => setReportedProgress(Number(e.target.value))}
                        className="mt-3 block w-full accent-[#047857]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="sdna-stage" className="block text-xs font-semibold text-[#033624]">
                        Stage
                      </label>
                      <select
                        id="sdna-stage"
                        value={stage}
                        onChange={(e) => setStage(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
                      >
                        <option value="Before">Before</option>
                        <option value="During">During</option>
                        <option value="After">After</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sdna-lat" className="block text-xs font-semibold text-[#033624]">
                        GPS Latitude
                      </label>
                      <input
                        id="sdna-lat"
                        type="number"
                        step="any"
                        value={claimedLat}
                        onChange={(e) => setClaimedLat(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sdna-lng" className="block text-xs font-semibold text-[#033624]">
                        GPS Longitude
                      </label>
                      <input
                        id="sdna-lng"
                        type="number"
                        step="any"
                        value={claimedLng}
                        onChange={(e) => setClaimedLng(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#435A4F]">
                    <button
                      type="button"
                      onClick={captureBrowserGps}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#047857] hover:underline cursor-pointer"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Capture Device GPS</span>
                    </button>
                    <span>{gpsStatus || `Captured frames: ${capturedFrames.length}`}</span>
                  </div>

                  <button
                    type="submit"
                    disabled={capturedFrames.length === 0 || submitInspectionMutation.isPending}
                    className="flex w-full items-center justify-center gap-2 rounded-full surface-emerald-pill px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                  >
                    {submitInspectionMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ScanSearch className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Verify SiteDNA &amp; Record Inspection</span>
                  </button>
                </form>
              </div>
            </section>
          ) : null}

          {/* BENTO SECTION 3: Construction Change Intelligence */}
          <section className="bento-rise bento-delay-4 rounded-2xl border border-[#D1FAE5] bg-white overflow-hidden shadow-[0_14px_34px_-24px_rgba(3,54,36,0.16)]">
            <div className="border-b border-[#D1FAE5] px-6 py-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-mono text-xs text-[#047857]">
                  Construction Change Intelligence · Multi-Month Visual Progression
                </span>
                <h2 className="mt-1 font-editorial text-xl sm:text-2xl font-semibold text-[#033624]">
                  Reported Progress vs OpenCV Visual Structural Evidence
                </h2>
              </div>
              <ReliabilityPill status={dossier.changeIntelligence.overallReliability} />
            </div>

            <div className="p-6 space-y-6">
              {comparisons.length === 0 ? (
                <EmptyState
                  title="At least two chronological inspections needed"
                  description="Capture another SiteDNA inspection to generate longitudinal visual change comparisons."
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Chart & Longitudinal Comparison List */}
                  <div className="lg:col-span-6 space-y-5">
                    <div className="rounded-xl border border-[#D1FAE5] bg-[#eff0ea]/60 p-4">
                      <p className="text-xs font-semibold text-[#033624] mb-3">
                        Reported % vs Observed Visual Change Index
                      </p>
                      <ProgressVsVisualChart series={dossier.progressVsVisualSeries} />
                    </div>

                    <div className="divide-y divide-[#E6F4EC] rounded-xl border border-[#D1FAE5] overflow-hidden">
                      {comparisons.map((cmp, idx) => {
                        const selected = idx === selectedComparisonIdx;
                        return (
                          <button
                            key={cmp.comparisonLabel}
                            type="button"
                            onClick={() => setSelectedComparisonIdx(idx)}
                            className={`w-full text-left p-4 transition-colors cursor-pointer border-l-[3px] ${
                              selected
                                ? 'bg-[#ECFDF5] border-l-[#047857]'
                                : 'bg-white hover:bg-[#ECFDF5]/40 border-l-transparent'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-sm text-[#033624]">
                                {cmp.comparisonLabel}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  cmp.discrepancyFlagged
                                    ? 'bg-red-100 text-[#991B1B]'
                                    : cmp.statusLabel === 'Uncertain'
                                      ? 'bg-amber-100 text-[#92400E]'
                                      : 'bg-[#D1FAE5] text-[#065F46]'
                                }`}
                              >
                                {cmp.statusLabel}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-4 text-xs font-mono text-[#435A4F]">
                              <span>Reported Δ: {cmp.reportedDeltaPct >= 0 ? `+${cmp.reportedDeltaPct}` : cmp.reportedDeltaPct} pp</span>
                              <span>Visual Change: {cmp.visualChangePct}%</span>
                              <span>SSIM: {cmp.ssimScore}</span>
                            </div>
                            <p className="mt-1.5 text-xs text-[#092218] leading-relaxed">{cmp.finding}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Pair Visual Diff Inspector */}
                  {activeComparison ? (
                    <div className="lg:col-span-6 rounded-2xl border border-[#D1FAE5] bg-[#ECFDF5]/45 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs text-[#047857]">OpenCV Change Detection Map</span>
                          <h3 className="font-editorial text-lg font-semibold text-[#033624]">
                            {activeComparison.comparisonLabel}
                          </h3>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#064E3B]">
                          {activeComparison.fromProgress}% to {activeComparison.toProgress}%
                        </span>
                      </div>

                      {(() => {
                        const fromIns = inspections.find((i) => i.inspectionId === activeComparison.fromInspectionId);
                        const toIns = inspections.find((i) => i.inspectionId === activeComparison.toInspectionId);
                        return (
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-xl border border-[#D1FAE5] bg-white p-2 space-y-1">
                              <img
                                src={fromIns?.capture?.imageUrl}
                                alt={fromIns?.inspectionLabel || 'Previous capture'}
                                className="h-28 w-full rounded-lg object-cover"
                              />
                              <p className="text-[11px] font-medium text-[#435A4F]">
                                {fromIns?.inspectionLabel} ({fromIns?.reportedProgress}%)
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#D1FAE5] bg-white p-2 space-y-1">
                              <img
                                src={toIns?.capture?.imageUrl}
                                alt={toIns?.inspectionLabel || 'Current capture'}
                                className="h-28 w-full rounded-lg object-cover"
                              />
                              <p className="text-[11px] font-medium text-[#435A4F]">
                                {toIns?.inspectionLabel} ({toIns?.reportedProgress}%)
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#A7F3D0] bg-white p-2 space-y-1">
                              {activeComparison.diffOverlayDataUrl ? (
                                <img
                                  src={activeComparison.diffOverlayDataUrl}
                                  alt="OpenCV structural change highlight overlay"
                                  className="h-28 w-full rounded-lg object-cover"
                                />
                              ) : (
                                <div className="h-28 w-full rounded-lg bg-[#ECFDF5] flex items-center justify-center text-xs text-[#047857] text-center px-2">
                                  Structural diff: {activeComparison.visualChangePct}%
                                </div>
                              )}
                              <p className="text-[11px] font-semibold text-[#047857]">
                                Visual Diff ({activeComparison.visualChangePct}%)
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="rounded-xl border border-[#D1FAE5] bg-white p-4 space-y-2 text-xs text-[#092218]">
                        <p className="font-semibold flex items-center gap-1.5">
                          <Activity className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                          <span>Assessment: {activeComparison.finding}</span>
                        </p>
                        <p className="text-[#435A4F] leading-relaxed">
                          {dossier.changeIntelligence.limitationNote}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          {/* CHRONOLOGICAL SITEDNA INSPECTION TIMELINE */}
          <section className="bento-rise bento-delay-5 rounded-2xl border border-[#D1FAE5] bg-white overflow-hidden">
            <div className="border-b border-[#D1FAE5] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-semibold text-[#033624]">
                Chronological SiteDNA Evidence Timeline
              </h2>
              <Link
                to={user ? `/workspace/projects/${project.projectId}` : `/projects/${project.projectId}`}
                className="text-xs font-semibold text-[#047857] hover:underline"
              >
                Open Project Financial &amp; Audit File →
              </Link>
            </div>

            {inspections.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No Active Proof inspections recorded yet" />
              </div>
            ) : (
              <div className="divide-y divide-[#E6F4EC]">
                {inspections.map((ins) => (
                  <div
                    key={ins.inspectionId}
                    className="p-6 grid gap-5 lg:grid-cols-[180px_1fr_auto] items-start"
                  >
                    <div className="rounded-xl border border-[#D1FAE5] overflow-hidden bg-[#033624]">
                      <img
                        src={ins.capture.imageUrl}
                        alt={ins.inspectionLabel}
                        className="h-32 w-full object-cover"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#047857]">
                          {ins.inspectionId}
                        </span>
                        <StatusBadge status={ins.stage} />
                        <ReliabilityPill status={ins.aiReport?.evidenceReliability} />
                        <StatusBadge status={ins.auditorDecision?.status || 'Unreviewed'} />
                      </div>
                      <h3 className="font-editorial text-lg font-semibold text-[#033624]">
                        {ins.inspectionLabel} · Claimed {ins.reportedProgress}% Completion
                      </h3>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#435A4F]">
                        <span>Captured: {formatShortDateTime(ins.capturedAt)}</span>
                        <span>ORB Scene Match: {ins.aiReport?.sceneMatchScore ?? 0}% ({ins.aiReport?.orbGoodMatches ?? 0} features)</span>
                        <span>GPS Drift: {ins.capture?.gpsDriftMeters ?? 0} m</span>
                        <span>
                          Capture: {ins.aiReport?.panDetected ? 'Pan verified' : `${ins.capture?.keyframeCount || 1} frame(s)`}
                        </span>
                      </div>
                      {(ins.aiReport?.findings || []).map((f, idx) => (
                        <p key={`${ins.inspectionId}-f-${idx}`} className="text-xs text-[#092218]">
                          • {f}
                        </p>
                      ))}
                      {ins.auditorDecision?.note ? (
                        <p className="text-xs font-medium text-[#064E3B] bg-[#ECFDF5] border border-[#D1FAE5] rounded-xl px-3 py-2">
                          Auditor Note ({ins.auditorDecision.reviewedByName || 'Auditor'}): {ins.auditorDecision.note}
                        </p>
                      ) : null}
                    </div>

                    {canReview ? (
                      <div className="w-full lg:w-64 space-y-2 rounded-xl border border-[#D1FAE5] bg-[#eff0ea]/60 p-3.5">
                        <input
                          type="text"
                          value={reviewNotes[ins.inspectionId] ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [ins.inspectionId]: e.target.value }))
                          }
                          placeholder="Audit note (optional)"
                          className="block w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs"
                        />
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            disabled={reviewMutation.isPending}
                            onClick={() =>
                              reviewMutation.mutate({
                                inspectionId: ins.inspectionId,
                                status: 'Verified',
                                note: reviewNotes[ins.inspectionId] || 'Verified against SiteDNA.',
                              })
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#047857] py-1.5 text-[11px] font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Verify
                          </button>
                          <button
                            type="button"
                            disabled={reviewMutation.isPending}
                            onClick={() =>
                              reviewMutation.mutate({
                                inspectionId: ins.inspectionId,
                                status: 'Uncertain',
                                note: reviewNotes[ins.inspectionId] || 'Lighting/angle variance noted.',
                              })
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCE7E0] bg-white py-1.5 text-[11px] font-semibold text-[#435A4F] hover:bg-[#ECFDF5] cursor-pointer"
                          >
                            <HelpCircle className="h-3 w-3" /> Uncertain
                          </button>
                          <button
                            type="button"
                            disabled={reviewMutation.isPending}
                            onClick={() =>
                              reviewMutation.mutate({
                                inspectionId: ins.inspectionId,
                                status: 'Flagged',
                                note: reviewNotes[ins.inspectionId] || 'Physical inspection ordered.',
                              })
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 py-1.5 text-[11px] font-semibold text-[#991B1B] hover:bg-red-100 cursor-pointer"
                          >
                            <AlertTriangle className="h-3 w-3" /> Flag
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="rounded-2xl border border-[#D1FAE5] bg-[#ECFDF5]/60 px-5 py-3.5 text-xs text-[#064E3B] flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#047857] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Technical Guardrail:</strong> Visual change metrics indicate relative surface deltas
              only. Lighting shifts, weather, camera angle changes, and concealed structural work can affect
              computer vision; human field review remains authoritative before concluding non-compliance.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
