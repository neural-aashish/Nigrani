import { useState } from 'react';
import { Activity, CalendarClock, Crosshair, Fingerprint, MapPin, Satellite, ShieldCheck } from 'lucide-react';

const EVIDENCE_SITES = [
  {
    id: 'NGR-RJ-2026-0148',
    name: 'Bassi community water reservoir',
    work: 'Rainwater harvesting pond',
    village: 'Mundiya Ramsar',
    panchayat: 'Bassi',
    district: 'Jaipur',
    latitude: 26.84572,
    longitude: 75.80241,
    captured: '14 Dec 2026 · 08:42 IST',
    stage: 'After construction',
    area: '1.8 ha',
    source: 'Field phone GPS · EXIF linked',
    checksum: 'b9a4…83d1',
    confidence: 'Coordinate match · 4 m',
    footprint: 'M 495 286 L 654 272 L 680 379 L 515 398 Z',
    marker: [590, 337],
    variant: 0,
  },
  {
    id: 'NGR-RJ-2026-0172',
    name: 'Chaksu rural link road',
    work: 'Road resurfacing · 2.4 km',
    village: 'Shivdaspura',
    panchayat: 'Chaksu',
    district: 'Jaipur',
    latitude: 26.60581,
    longitude: 75.94928,
    captured: '12 Dec 2026 · 11:16 IST',
    stage: 'During construction',
    area: '2.4 km',
    source: 'Field phone GPS · EXIF linked',
    checksum: '0e25…c51a',
    confidence: 'Coordinate match · 6 m',
    footprint: 'M 290 444 L 390 401 L 617 217 L 650 251 L 423 437 L 318 482 Z',
    marker: [444, 380],
    variant: 1,
  },
  {
    id: 'NGR-RJ-2026-0206',
    name: 'Danta Ramgarh school approach',
    work: 'Interlocking block paving',
    village: 'Kachwa',
    panchayat: 'Danta Ramgarh',
    district: 'Sikar',
    latitude: 27.23816,
    longitude: 75.23645,
    captured: '09 Dec 2026 · 09:03 IST',
    stage: 'Before construction',
    area: '0.64 km',
    source: 'Field phone GPS · EXIF linked',
    checksum: '452c…912e',
    confidence: 'Coordinate match · 5 m',
    footprint: 'M 730 330 L 857 302 L 878 395 L 749 419 Z',
    marker: [803, 361],
    variant: 2,
  },
];

const FIELD_SHAPES = [
  ['M0 80 145 50 204 97 82 190 0 178', '#526e48'],
  ['M170 42 304 58 280 166 204 97', '#667c4c'],
  ['M304 58 449 25 478 127 280 166', '#405f43'],
  ['M449 25 600 65 566 178 478 127', '#72824f'],
  ['M600 65 786 43 821 136 566 178', '#536b46'],
  ['M0 178 82 190 198 288 30 337 0 294', '#71814c'],
  ['M82 190 204 97 280 166 198 288', '#405c40'],
  ['M280 166 478 127 497 246 371 283 198 288', '#6c7c48'],
  ['M478 127 566 178 660 235 497 246', '#455e3f'],
  ['M566 178 821 136 820 246 660 235', '#77814b'],
  ['M30 337 198 288 247 397 126 455 18 424', '#4e6744'],
  ['M198 288 371 283 397 402 247 397', '#75834d'],
  ['M371 283 497 246 660 235 646 376 525 435 397 402', '#4b6542'],
  ['M660 235 820 246 818 405 646 376', '#657449'],
  ['M126 455 247 397 397 402 430 520 279 548 124 515', '#71804d'],
  ['M397 402 525 435 646 376 818 405 803 520 614 535 430 520', '#3f5a3e'],
];

function SatellitePlate({ site, compact = false }) {
  const [cx, cy] = site.marker;
  return (
    <svg
      viewBox="0 0 820 560"
      role="img"
      aria-label={`Illustrative satellite view of ${site.name}, ${site.village}`}
      className={`block h-full w-full ${compact ? 'min-h-44' : 'min-h-72'}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`terrain-${site.variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#243b2e" />
          <stop offset="1" stopColor="#182e26" />
        </linearGradient>
        <pattern id={`grain-${site.variant}`} width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="3" r="0.8" fill="#d3c08c" fillOpacity="0.18" />
          <circle cx="10" cy="9" r="0.6" fill="#101f19" fillOpacity="0.34" />
        </pattern>
        <pattern id={`crop-${site.variant}`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
          <path d="M2 0V18M8 0V18M14 0V18" stroke="#bfba7f" strokeOpacity="0.13" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="820" height="560" fill={`url(#terrain-${site.variant})`} />
      <path d="M0 0H820V560H0Z" fill="#354b37" fillOpacity="0.2" />
      {FIELD_SHAPES.map(([shape, color], index) => (
        <g key={shape}>
          <path d={shape} fill={color} stroke="#c2b78a" strokeOpacity="0.2" strokeWidth="2" />
          {index % 2 === site.variant % 2 ? <path d={shape} fill={`url(#crop-${site.variant})`} /> : null}
        </g>
      ))}
      <path d="M-30 510 85 433 207 383 322 288 450 246 550 155 682 101 850 62" fill="none" stroke="#9b9274" strokeOpacity="0.8" strokeWidth="19" />
      <path d="M-30 510 85 433 207 383 322 288 450 246 550 155 682 101 850 62" fill="none" stroke="#c5b891" strokeOpacity="0.58" strokeWidth="3" />
      <path d="M-20 140 117 204 220 228 312 208 433 226 540 296 692 323 830 302" fill="none" stroke="#c2b588" strokeOpacity="0.55" strokeWidth="9" />
      <path d="M112 0 146 67 142 138 184 207 167 299 210 364 188 560" fill="none" stroke="#c0b186" strokeOpacity="0.46" strokeWidth="6" />
      <path d="M661 0 620 68 640 133 603 199 628 258 593 329 620 399 580 560" fill="none" stroke="#202f28" strokeWidth="18" />
      <path d="M661 0 620 68 640 133 603 199 628 258 593 329 620 399 580 560" fill="none" stroke="#b3a783" strokeOpacity="0.47" strokeWidth="2" />
      <g fill="#c7b78d" fillOpacity="0.78">
        <rect x="344" y="85" width="19" height="11" transform="rotate(-8 344 85)" />
        <rect x="370" y="79" width="14" height="10" transform="rotate(-8 370 79)" />
        <rect x="397" y="95" width="24" height="12" transform="rotate(7 397 95)" />
        <rect x="436" y="77" width="17" height="13" transform="rotate(-3 436 77)" />
        <rect x="461" y="99" width="14" height="9" transform="rotate(8 461 99)" />
        <rect x="380" y="119" width="21" height="10" transform="rotate(-4 380 119)" />
        <rect x="420" y="126" width="15" height="10" transform="rotate(5 420 126)" />
      </g>
      <path d={site.footprint} fill="#a4df8b" fillOpacity="0.17" stroke="#c7f0a7" strokeWidth="3" strokeDasharray="10 6" />
      <circle cx={cx} cy={cy} r="25" fill="#a5d68b" fillOpacity="0.16" />
      <circle cx={cx} cy={cy} r="11" fill="#f5f6e7" stroke="#175d40" strokeWidth="5" />
      <path d={`M${cx - 28} ${cy}H${cx + 28}M${cx} ${cy - 28}V${cy + 28}`} stroke="#f4f4e8" strokeOpacity="0.9" strokeWidth="1.5" />
      <rect width="820" height="560" fill={`url(#grain-${site.variant})`} />
      {!compact ? (
        <g fill="#f2f3e8" fontFamily="IBM Plex Mono, monospace" fontSize="11" letterSpacing="1.5">
          <text x="18" y="26">26°{Math.floor(site.latitude)}′ N</text>
          <text x="18" y="543">75°{Math.floor(site.longitude)}′ E</text>
          <text x="738" y="30">N ↑</text>
        </g>
      ) : null}
    </svg>
  );
}

function MetadataRow({ icon: Icon, label, value, mono = false }) {
  return (
    <div className="grid grid-cols-[18px_104px_1fr] items-start gap-2 border-b border-emerald-950/10 py-3 last:border-b-0">
      <Icon className="mt-0.5 h-4 w-4 text-emerald-800" aria-hidden="true" />
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-xs font-medium leading-relaxed text-[#123B2B] ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

export function SatelliteEvidencePage() {
  const [selectedId, setSelectedId] = useState(EVIDENCE_SITES[0].id);
  const site = EVIDENCE_SITES.find((item) => item.id === selectedId) || EVIDENCE_SITES[0];

  return (
    <div className="space-y-6 animate-settle">
      <header className="flex flex-col gap-4 border-b border-emerald-950/15 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-emerald-800">FIELD EVIDENCE / RAJASTHAN</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-[#123B2B] sm:text-3xl">Satellite &amp; geo-tagged evidence</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Compare a site footprint with capture coordinates, timestamp, and image integrity details.
            Sample records are marked as demonstration data.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 border border-emerald-800/20 bg-white px-3 py-2 text-xs font-medium text-emerald-900">
          <span className="h-2 w-2 bg-amber-500" aria-hidden="true" />
          Demonstration imagery
        </span>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(330px,0.75fr)]">
        <section className="min-w-0 border border-emerald-950/15 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-950/10 px-4 py-3 sm:px-5">
            <div>
              <p className="font-mono text-[11px] text-emerald-900">{site.id}</p>
              <h2 className="mt-1 text-sm font-semibold text-[#123B2B]">{site.name}</h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500">
              <Satellite className="h-4 w-4 text-emerald-800" aria-hidden="true" />
              SIMULATED RASTER · 0.5 M / PX
            </div>
          </div>

          <div className="relative bg-[#23382D]">
            <div className="aspect-[1.42] max-h-[540px] min-h-[300px] w-full overflow-hidden sm:min-h-[380px]">
              <SatellitePlate site={site} />
            </div>
            <div className="pointer-events-none absolute left-3 top-3 border border-white/35 bg-[#10281e]/85 px-3 py-2 text-[10px] text-white backdrop-blur-sm">
              <span className="block font-mono text-emerald-200">ILLUSTRATIVE VIEW</span>
              <span className="mt-1 block">Not a live satellite feed</span>
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 bg-[#10281e]/85 px-3 py-2 text-[10px] text-white backdrop-blur-sm">
              <span className="h-3 w-4 border border-dashed border-lime-200 bg-lime-300/20" aria-hidden="true" />
              Project boundary
            </div>
          </div>

          <div className="grid gap-0 border-t border-emerald-950/10 bg-[#F7FAF7] sm:grid-cols-3">
            <div className="border-b border-emerald-950/10 px-4 py-3 sm:border-b-0 sm:border-r sm:px-5">
              <p className="font-mono text-[10px] text-slate-500">PROJECT STAGE</p>
              <p className="mt-1 text-sm font-semibold text-[#123B2B]">{site.stage}</p>
            </div>
            <div className="border-b border-emerald-950/10 px-4 py-3 sm:border-b-0 sm:border-r sm:px-5">
              <p className="font-mono text-[10px] text-slate-500">SITE / WORK LENGTH</p>
              <p className="mt-1 text-sm font-semibold text-[#123B2B]">{site.area}</p>
            </div>
            <div className="px-4 py-3 sm:px-5">
              <p className="font-mono text-[10px] text-slate-500">LOCATION</p>
              <p className="mt-1 text-sm font-semibold text-[#123B2B]">{site.village}, {site.district}</p>
            </div>
          </div>
        </section>

        <aside className="border border-emerald-950/15 bg-white">
          <div className="border-b border-emerald-950/10 px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-[#123B2B]">Site record</h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Coordinates linked
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{site.work}</p>
          </div>

          <div className="px-4 sm:px-5">
            <MetadataRow icon={MapPin} label="Coordinates" value={`${site.latitude.toFixed(5)}° N, ${site.longitude.toFixed(5)}° E`} mono />
            <MetadataRow icon={Crosshair} label="GPS check" value={site.confidence} />
            <MetadataRow icon={CalendarClock} label="Captured" value={site.captured} />
            <MetadataRow icon={Activity} label="Metadata" value={site.source} />
            <MetadataRow icon={Fingerprint} label="File digest" value={`SHA-256 ${site.checksum}`} mono />
          </div>

          <div className="border-t border-emerald-950/10 bg-[#F7FAF7] px-4 py-4 sm:px-5">
            <p className="font-mono text-[10px] text-emerald-900">SAMPLE EVIDENCE INDEX</p>
            <div className="mt-3 space-y-1">
              {EVIDENCE_SITES.map((item) => {
                const active = item.id === site.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex w-full items-start justify-between gap-3 border-l-2 px-3 py-2.5 text-left transition-colors ${active ? 'border-emerald-700 bg-white text-[#123B2B]' : 'border-transparent text-slate-600 hover:bg-white'}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">{item.name}</span>
                      <span className="mt-1 block font-mono text-[10px] text-slate-500">{item.id} · {item.panchayat}</span>
                    </span>
                    <span className={`mt-1 h-2 w-2 shrink-0 ${active ? 'bg-emerald-700' : 'bg-slate-300'}`} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Images and coordinates on this screen are fictional prototype records. A real satellite
              provider and field upload pipeline are not connected.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
