import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, MapPin, Navigation, Radar } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';

const STATUS_COLORS = {
  Completed: '#047857',
  'In Progress': '#0284C7',
  'Pending Verification': '#D97706',
  Delayed: '#EA580C',
  'Flagged for Review': '#DC2626',
  Approved: '#059669',
  Submitted: '#10B981',
  Draft: '#64748B',
  'Not Started': '#475569',
  Closed: '#033624',
};

function createEmeraldGridLayer() {
  const GridLayer = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement('canvas');
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const ctx = tile.getContext('2d');
      ctx.fillStyle = '#04291C';
      ctx.fillRect(0, 0, size.x, size.y);

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 1;
      for (let step = 0; step <= size.x; step += 64) {
        ctx.beginPath();
        ctx.moveTo(step, 0);
        ctx.lineTo(step, size.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, step);
        ctx.lineTo(size.x, step);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.font = '10px monospace';
      ctx.fillText(`${coords.z}/${coords.x}/${coords.y}`, 8, 16);
      return tile;
    },
  });
  return new GridLayer();
}

export function GisProjectMap({
  projects = [],
  detailPrefix = '/projects',
  heightClass = 'h-[470px]',
  initialBaseLayer = 'satellite',
}) {
  const { tx } = useLanguage();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const baseLayerRef = useRef(null);

  const [baseLayer, setBaseLayer] = useState(initialBaseLayer);
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const geoProjects = useMemo(
    () =>
      projects
        .map((p) => {
          const lat = p.latitude ?? p.location?.coordinates?.[1];
          const lng = p.longitude ?? p.location?.coordinates?.[0];
          if (typeof lat !== 'number' || typeof lng !== 'number') return null;
          return { ...p, _lat: lat, _lng: lng };
        })
        .filter(Boolean),
    [projects]
  );

  const activeProject = useMemo(
    () => geoProjects.find((p) => p.projectId === selectedProjectId) || geoProjects[0] || null,
    [geoProjects, selectedProjectId]
  );

  // Initialize Leaflet map once cleanly
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [26.8321, 75.7873],
      zoom: 7,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const markersGroup = L.featureGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = markersGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      baseLayerRef.current = null;
    };
  }, []);

  // Switch GIS base tile layer (with offline-resilient grid backing)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return undefined;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    let nextLayer;
    if (baseLayer === 'grid') {
      nextLayer = createEmeraldGridLayer();
    } else if (baseLayer === 'street') {
      nextLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      });
    } else {
      nextLayer = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri World Imagery',
          maxZoom: 19,
        }
      );
    }

    let tileErrors = 0;
    nextLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 4 && baseLayer !== 'grid') {
        setBaseLayer('grid');
      }
    });

    nextLayer.addTo(map);
    nextLayer.bringToBack?.();
    baseLayerRef.current = nextLayer;
  }, [baseLayer]);

  // Render GIS project markers, geofence rings, and corridor parcels
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return undefined;

    group.clearLayers();
    if (geoProjects.length === 0) return undefined;

    geoProjects.forEach((proj) => {
      const color = STATUS_COLORS[proj.status] || '#047857';
      const isSelected = activeProject?.projectId === proj.projectId;

      if (isSelected) {
        L.circle([proj._lat, proj._lng], {
          radius: 1800,
          color: '#34D399',
          weight: 1.5,
          dashArray: '5 4',
          fillColor: '#10B981',
          fillOpacity: 0.14,
        }).addTo(group);
      }

      const marker = L.circleMarker([proj._lat, proj._lng], {
        radius: isSelected ? 10 : 7,
        color: '#FFFFFF',
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      marker.bindTooltip(`${proj.projectId} · ${proj.district}`, {
        direction: 'top',
        offset: [0, -6],
      });

      marker.on('click', () => {
        setSelectedProjectId(proj.projectId);
      });

      marker.addTo(group);
    });

    const bounds = group.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [geoProjects, activeProject?.projectId]);

  return (
    <div className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE7E0] bg-[#F7FAF8] px-4 py-3">
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-[#047857]" aria-hidden="true" />
          <span className="font-display text-sm font-bold text-[#092218]">
            {tx('GIS Spatial Project Atlas', 'GIS स्थानिक परियोजना मानचित्र')}
          </span>
          <span className="font-mono text-xs text-[#435A4F]">
            ({geoProjects.length} {tx('geo-pinned sites', 'भू-चिह्नित कार्य')})
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE7E0] bg-white p-0.5 text-xs font-semibold">
          <Layers className="ml-1.5 mr-1 h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
          {[
            { id: 'satellite', en: 'Satellite', hi: 'सैटेलाइट' },
            { id: 'street', en: 'Street GIS', hi: 'सड़क मानचित्र' },
            { id: 'grid', en: 'Survey Grid', hi: 'सर्वे ग्रिड' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setBaseLayer(opt.id)}
              className={`rounded-[3px] px-2.5 py-1 transition-colors cursor-pointer ${
                baseLayer === opt.id
                  ? 'bg-[#033624] text-white'
                  : 'text-[#435A4F] hover:text-[#092218]'
              }`}
            >
              {tx(opt.en, opt.hi)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px]">
        <div className="relative bg-[#04291C]">
          <div
            ref={mapContainerRef}
            className={`w-full ${heightClass} z-0`}
            aria-label="Interactive GIS project map"
          />
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-[4px] border border-emerald-900 bg-[#033624]/92 px-3 py-1.5 text-[11px] font-mono text-emerald-100">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#047857] border border-white" />
              {tx('Completed', 'पूर्ण')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7] border border-white" />
              {tx('In Progress', 'प्रगति पर')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D97706] border border-white" />
              {tx('Pending Verify', 'सत्यापन लंबित')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626] border border-white" />
              {tx('Flagged', 'चिह्नित')}
            </span>
          </div>
        </div>

        <aside className="border-t lg:border-t-0 lg:border-l border-[#DCE7E0] bg-white p-5 flex flex-col justify-between gap-4">
          {activeProject ? (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#047857]">
                    {activeProject.projectId}
                  </span>
                  <StatusBadge status={activeProject.status} />
                </div>

                <h3 className="font-display text-base font-bold text-[#092218] leading-snug">
                  {activeProject.name}
                </h3>

                <div className="flex items-start gap-2 text-xs text-[#435A4F]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                  <span>
                    {activeProject.village}, {activeProject.gramPanchayat}, {activeProject.district}
                  </span>
                </div>

                <div className="rounded-[4px] border border-[#DCE7E0] bg-[#F7FAF8] p-3 space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#435A4F]">{tx('Coordinates', 'निर्देशांक')}</span>
                    <span className="font-semibold text-[#092218]">
                      {activeProject._lat.toFixed(4)}° N, {activeProject._lng.toFixed(4)}° E
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#435A4F]">{tx('Sanctioned', 'स्वीकृत राशि')}</span>
                    <span className="font-semibold text-[#092218]">
                      {formatINR(activeProject.sanctionedBudget)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#435A4F]">{tx('Progress', 'भौतिक प्रगति')}</span>
                    <span className="font-semibold text-[#047857]">
                      {activeProject.physicalProgress}%
                    </span>
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase text-[#435A4F] mb-2">
                    {tx('Jump to Mapped Site', 'नक्शे पर साइट चुनें')}
                  </p>
                  <div className="max-h-36 overflow-y-auto divide-y divide-[#DCE7E0] rounded-[4px] border border-[#DCE7E0]">
                    {geoProjects.slice(0, 8).map((item) => (
                      <button
                        key={item.projectId}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(item.projectId);
                          mapInstanceRef.current?.setView([item._lat, item._lng], 13, { animate: true });
                        }}
                        className={`w-full px-3 py-2 text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          activeProject.projectId === item.projectId
                            ? 'bg-[#ECFDF5] text-[#033624] font-semibold'
                            : 'hover:bg-[#F7FAF8] text-[#092218]'
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="font-mono text-[11px] shrink-0 text-[#047857]">
                          {item.district}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#DCE7E0]">
                <Link
                  to={`${detailPrefix}/${activeProject.projectId}`}
                  className="inline-flex items-center justify-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-[#065F46]"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tx('Open Full GIS & Satellite Record', 'पूर्ण GIS व सैटेलाइट रिकॉर्ड देखें')}</span>
                </Link>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#435A4F]">
              {tx('No geo-coordinated projects match the current filters.', 'फ़िल्टर से मेल खाने वाली कोई GIS परियोजना नहीं मिली।')}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
