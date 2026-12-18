import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Crosshair,
  Fingerprint,
  Layers,
  MapPin,
  Satellite,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { api, getApiErrorMessage } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';

function formatDateTime(iso) {
  if (!iso) return 'N/A';
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function MetadataRow({ icon: Icon, label, value, mono = false, highlight = '' }) {
  return (
    <div className="grid grid-cols-[18px_108px_1fr] items-start gap-2 border-b border-[#DCE7E0] py-2.5 last:border-b-0">
      <Icon className="mt-0.5 h-4 w-4 text-[#047857]" aria-hidden="true" />
      <span className="text-xs text-[#435A4F]">{label}</span>
      <span
        className={`text-xs font-medium leading-relaxed ${
          highlight || 'text-[#092218]'
        } ${mono ? 'font-mono break-all' : 'break-words'}`}
      >
        {value}
      </span>
    </div>
  );
}

export function SatelliteInspectorPanel({
  record,
  canReview = false,
  hideAiChecks = false,
  onReviewUpdated,
}) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState('swipe');
  const [wipePercent, setWipePercent] = useState(55);
  const [showOverlay, setShowOverlay] = useState(true);
  const [reviewStatus, setReviewStatus] = useState(record?.auditorReview?.status || 'Verified');
  const [reviewNote, setReviewNote] = useState(record?.auditorReview?.note || '');
  const [feedback, setFeedback] = useState(null);

  const reviewMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.patch(`/evidence/${record._id}/review`, payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message || 'Verification saved.' });
      await queryClient.invalidateQueries({ queryKey: ['geo-evidence'] });
      await queryClient.invalidateQueries({ queryKey: ['project-evidence'] });
      if (onReviewUpdated) onReviewUpdated(res.data?.evidence);
    },
    onError: (err) => {
      setFeedback({ type: 'error', message: getApiErrorMessage(err, 'Unable to update review.') });
    },
  });

  if (!record) return null;

  const sat = record.satellitePass || {};
  const field = record.fieldPhoto || {};
  const ai = record.aiScreening || {};
  const review = record.auditorReview || {};
  const driftHigh = (field.gpsDriftMeters ?? 0) > 50;
  const polygonPoints = (sat.footprintPolygon || []).map(([x, y]) => `${x},${y}`).join(' ');
  const [pinX, pinY] = field.pinPercent || [50, 50];

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
      {/* LEFT: INTERACTIVE SATELLITE & FIELD IMAGERY STAGE */}
      <section className="min-w-0 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE7E0] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#047857]">
                {record.projectId}
              </span>
              <span className="text-[11px] font-medium text-[#435A4F]">
                Geo-Tagged Evidence Pass
              </span>
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-[#092218] truncate">
              {record.title}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Evidence display mode"
            className="inline-flex border border-[#DCE7E0] bg-[#F7FAF8] rounded-[4px] p-0.5"
          >
            {[
              { id: 'swipe', label: 'Before / After Swipe' },
              { id: 'footprint', label: 'GeoJSON Overlay' },
              { id: 'field', label: 'Geo-Tagged Photo' },
            ].map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[3px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#033624] text-white'
                      : 'text-[#435A4F] hover:text-[#092218]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div key={`${record._id}-${viewMode}`} className="animate-shutter relative bg-[#033624]">
          {viewMode === 'swipe' ? (
            <div className="relative aspect-[4/3] max-h-[500px] w-full overflow-hidden select-none">
              {/* Base layer: BEFORE baseline satellite pass */}
              <img
                src={sat.beforeImageUrl}
                width={sat.beforeImageWidth || 1152}
                height={sat.beforeImageHeight || 864}
                alt={`Baseline satellite pass for ${record.projectId}`}
                className="absolute inset-0 h-full w-full object-cover"
              />
              {/* Clipped top layer: AFTER current satellite pass */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - wipePercent}% 0 0)` }}
              >
                <img
                  src={sat.afterImageUrl}
                  width={sat.afterImageWidth || 1024}
                  height={sat.afterImageHeight || 1024}
                  alt={`Current satellite pass for ${record.projectId}`}
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Vertical comparison divider */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white"
                style={{ left: `${wipePercent}%` }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[3px] border border-[#033624] bg-white px-2 py-1 font-mono text-[11px] font-bold text-[#033624]">
                  ↔
                </div>
              </div>

              <div className="pointer-events-none absolute left-3 top-3 rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-white">
                Current Pass · {formatDateTime(sat.afterCapturedAt)}
              </div>
              <div className="pointer-events-none absolute right-3 top-3 rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-emerald-100">
                Baseline · {formatDateTime(sat.beforeCapturedAt)}
              </div>
            </div>
          ) : viewMode === 'footprint' ? (
            <div className="relative aspect-[4/3] max-h-[500px] w-full overflow-hidden">
              <img
                src={sat.afterImageUrl}
                width={sat.afterImageWidth || 1024}
                height={sat.afterImageHeight || 1024}
                alt={`Orthophoto footprint for ${record.projectId}`}
                className="h-full w-full object-cover"
              />
              {showOverlay ? (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-label="Sanctioned project boundary and geo-tagged capture pin"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {polygonPoints ? (
                    <polygon
                      points={polygonPoints}
                      fill="#10B981"
                      fillOpacity="0.16"
                      stroke="#6EE7B7"
                      strokeWidth="0.65"
                      strokeDasharray="2 1.2"
                    />
                  ) : null}
                  <circle
                    cx={pinX}
                    cy={pinY}
                    r="5.5"
                    fill={driftHigh ? '#DC2626' : '#10B981'}
                    fillOpacity="0.24"
                  />
                  <circle
                    cx={pinX}
                    cy={pinY}
                    r="2.2"
                    fill="#FFFFFF"
                    stroke={driftHigh ? '#B91C1C' : '#033624'}
                    strokeWidth="0.85"
                  />
                </svg>
              ) : null}

              <div className="absolute left-3 top-3 flex items-center gap-2">
                <span className="rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-white">
                  {sat.resolutionLabel || '0.5 m / px'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowOverlay((v) => !v)}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-[3px] border border-emerald-700 bg-[#033624]/95 px-2.5 py-1 font-mono text-xs text-white hover:bg-[#064E3B] cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                <span>{showOverlay ? 'Hide Boundary' : 'Show Boundary'}</span>
              </button>
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-emerald-100">
                Pin: {field.latitude?.toFixed(5)}° N, {field.longitude?.toFixed(5)}° E · Drift{' '}
                {field.gpsDriftMeters} m
              </div>
            </div>
          ) : (
            <div className="relative aspect-[4/3] max-h-[500px] w-full overflow-hidden">
              <img
                src={field.imageUrl}
                width={field.imageWidth || 1152}
                height={field.imageHeight || 864}
                alt={`Geo-tagged field inspection photo for ${record.projectId}`}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-white">
                  <MapPin className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                  {field.latitude?.toFixed(5)}° N, {field.longitude?.toFixed(5)}° E · Bearing{' '}
                  {field.compassBearingDeg}°
                </span>
                <span className="rounded-[3px] border border-emerald-700 bg-[#033624]/90 px-2.5 py-1 font-mono text-xs text-[#6EE7B7]">
                  EXIF Verified
                </span>
              </div>
            </div>
          )}
        </div>

        {viewMode === 'swipe' ? (
          <div className="border-t border-[#DCE7E0] bg-[#F7FAF8] px-4 py-3 sm:px-5 flex items-center gap-4">
            <label htmlFor={`swipe-${record._id}`} className="font-mono text-xs text-[#064E3B] shrink-0">
              Compare Baseline ↔ Current
            </label>
            <input
              id={`swipe-${record._id}`}
              type="range"
              min={5}
              max={95}
              value={wipePercent}
              onChange={(e) => setWipePercent(Number(e.target.value))}
              className="w-full accent-[#047857] cursor-pointer"
            />
            <span className="font-mono text-xs font-semibold text-[#092218] w-10 text-right tabular-nums">
              {wipePercent}%
            </span>
          </div>
        ) : null}

        <div className={`grid border-t border-[#DCE7E0] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#DCE7E0] ${hideAiChecks ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          <div className="px-4 py-3 sm:px-5">
            <p className="font-mono text-xs text-[#435A4F]">Capture Stage</p>
            <p className="mt-0.5 text-sm font-semibold text-[#092218]">{record.stage} construction</p>
          </div>
          {hideAiChecks ? (
            <div className="px-4 py-3 sm:px-5">
              <p className="font-mono text-xs text-[#435A4F]">Project Progress</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-[#047857]">
                {record.projectInfo?.physicalProgress ?? 0}% reported
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 sm:px-5">
                <p className="font-mono text-xs text-[#435A4F]">Visual Change Score</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#047857]">
                  {sat.changeDetectionScore ?? 0}% surface delta
                </p>
              </div>
              <div className="px-4 py-3 sm:px-5">
                <p className="font-mono text-xs text-[#435A4F]">SSIM Structure Index</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#092218]">
                  {ai.ssimScore ?? 0} / 1.00
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* RIGHT: EXIF TELEMETRY, AI VERDICT & AUDITOR REVIEW */}
      <aside className="space-y-4">
        <div className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
          <div className="border-b border-[#DCE7E0] px-4 py-4 sm:px-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Satellite className="h-4 w-4 text-[#047857]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#092218]">
                {hideAiChecks ? 'Geo-Tag & Site Photograph Record' : 'Geo-Tag & EXIF Record'}
              </h3>
            </div>
            {!hideAiChecks ? <StatusBadge status={ai.verdict} /> : null}
          </div>

          <div className="px-4 sm:px-5 py-1">
            <MetadataRow
              icon={MapPin}
              label="GPS Coordinates"
              value={`${field.latitude?.toFixed(5)}° N, ${field.longitude?.toFixed(5)}° E`}
              mono
            />
            <MetadataRow
              icon={Crosshair}
              label="Geofence Drift"
              value={`${field.gpsDriftMeters} m from project centroid ${
                driftHigh ? '(Exceeds 50 m limit)' : '(Within tolerance)'
              }`}
              highlight={driftHigh ? 'text-[#B91C1C]' : 'text-[#047857]'}
            />
            <MetadataRow
              icon={CalendarClock}
              label="Captured At"
              value={formatDateTime(field.capturedAt)}
            />
            <MetadataRow
              icon={Activity}
              label="Device / Source"
              value={`${field.deviceModel} · Alt ${field.altitudeMeters ?? 360} m`}
            />
            {!hideAiChecks ? (
              <>
                <MetadataRow
                  icon={Fingerprint}
                  label="SHA-256 Digest"
                  value={field.sha256Checksum?.slice(0, 24) + '…'}
                  mono
                />
                <MetadataRow
                  icon={ShieldCheck}
                  label="Perceptual Hash"
                  value={`pHash ${field.perceptualHash} · ${
                    ai.duplicateMatchFound
                      ? `Duplicate (${ai.similarityPct || 100}% match with ${ai.matchedProjectId || 'registry'})`
                      : 'Unique across registry'
                  }`}
                  highlight={ai.duplicateMatchFound ? 'text-[#B91C1C]' : 'text-[#047857]'}
                  mono
                />
              </>
            ) : null}
          </div>

          {!hideAiChecks && ai.notes ? (
            <div
              className={`border-t px-4 py-3.5 sm:px-5 text-xs leading-relaxed flex items-start gap-2 ${
                ai.duplicateMatchFound
                  ? 'border-red-300 bg-red-50 text-[#991B1B]'
                  : ai.verdict === 'Verified Match'
                    ? 'border-[#DCE7E0] bg-[#ECFDF5]/60 text-[#064E3B]'
                    : 'border-amber-200 bg-amber-50 text-[#92400E]'
              }`}
            >
              {ai.verdict === 'Verified Match' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#047857]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" aria-hidden="true" />
              )}
              <span>{ai.notes}</span>
            </div>
          ) : null}
        </div>

        {/* AUDITOR VERIFICATION PANEL */}
        <div className="border border-[#DCE7E0] bg-white p-4 sm:p-5 rounded-[4px] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#092218]">Auditor Verification</h3>
            <StatusBadge status={review.status || 'Unreviewed'} />
          </div>

          {review.note ? (
            <p className="text-xs text-[#435A4F] bg-[#F7FAF8] border border-[#DCE7E0] p-3 rounded-[3px]">
              “{review.note}”
              {review.reviewedByName ? (
                <span className="block mt-1 font-mono text-[11px] text-[#047857]">
                  Reviewed by {review.reviewedByName}
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-xs text-[#435A4F]">
              No auditor field remark recorded yet for this satellite pass.
            </p>
          )}

          {feedback ? (
            <div
              role="status"
              className={`rounded-[4px] border px-3 py-2 text-xs ${
                feedback.type === 'success'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
                  : 'border-red-200 bg-red-50 text-[#991B1B]'
              }`}
            >
              {feedback.message}
            </div>
          ) : null}

          {canReview ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                reviewMutation.mutate({ status: reviewStatus, note: reviewNote.trim() });
              }}
              className="border-t border-[#DCE7E0] pt-3 space-y-3"
            >
              <div>
                <label htmlFor={`rev-status-${record._id}`} className="block text-xs font-semibold text-[#092218]">
                  Auditor Decision
                </label>
                <select
                  id={`rev-status-${record._id}`}
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value)}
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-xs text-[#092218] focus:border-[#047857] focus:outline-none"
                >
                  <option value="Verified">Verified (Matches Sanction)</option>
                  <option value="Flagged">Flagged (Requires Field Inspection)</option>
                  <option value="Unreviewed">Unreviewed</option>
                </select>
              </div>
              <div>
                <label htmlFor={`rev-note-${record._id}`} className="block text-xs font-semibold text-[#092218]">
                  Inspection Note
                </label>
                <textarea
                  id={`rev-note-${record._id}`}
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Document field observation or satellite discrepancy..."
                  className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-xs text-[#092218] focus:border-[#047857] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={reviewMutation.isPending}
                className="w-full rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] disabled:opacity-60 cursor-pointer"
              >
                {reviewMutation.isPending ? 'Saving Verdict…' : 'Save Auditor Verdict'}
              </button>
            </form>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
