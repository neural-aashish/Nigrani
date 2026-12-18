import '@xyflow/react/dist/style.css';

import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
} from '@xyflow/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  FileSearch,
  FileText,
  GitBranch,
  IndianRupee,
  Layers,
  Loader2,
  MapPin,
  Network,
  RotateCcw,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLanguage } from '../../context/LanguageContext';
import { AI_REQUEST_TIMEOUT_MS, api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

const ENTITY_STYLE = {
  project: {
    badge: 'PROJECT',
    border: 'border-[#047857]',
    flaggedBorder: 'border-red-500',
    headerBg: 'bg-[#033624] text-white',
    flaggedHeaderBg: 'bg-[#991B1B] text-white',
    icon: Layers,
    minimap: '#047857',
  },
  contractor: {
    badge: 'CONTRACTOR',
    border: 'border-[#A7F3D0]',
    headerBg: 'bg-[#ECFDF5] text-[#064E3B]',
    icon: Building2,
    minimap: '#059669',
  },
  image: {
    badge: 'PHOTO EVIDENCE',
    border: 'border-red-400',
    headerBg: 'bg-red-50 text-[#991B1B]',
    icon: Camera,
    minimap: '#DC2626',
  },
  invoice: {
    badge: 'INVOICE / BILL',
    border: 'border-amber-400',
    headerBg: 'bg-amber-50 text-[#92400E]',
    icon: FileText,
    minimap: '#D97706',
  },
  location: {
    badge: 'GPS LOCATION',
    border: 'border-amber-500',
    headerBg: 'bg-amber-50 text-[#92400E]',
    icon: MapPin,
    minimap: '#F59E0B',
  },
  expenditure: {
    badge: 'EXPENDITURE',
    border: 'border-red-400',
    headerBg: 'bg-red-50 text-[#991B1B]',
    icon: IndianRupee,
    minimap: '#B91C1C',
  },
};

function GraphEntityNode({ data, selected }) {
  const cfg = ENTITY_STYLE[data.nodeType] || ENTITY_STYLE.project;
  const Icon = cfg.icon;
  const isFlaggedProj =
    data.nodeType === 'project' && data.details?.status === 'Flagged for Review';
  const isReusedImg =
    data.nodeType === 'image' && Boolean(data.details?.isCrossProjectReuse);
  const isDupInv =
    data.nodeType === 'invoice' && Boolean(data.details?.isRepeatedAcrossProjects);

  const borderClass =
    selected
      ? 'border-[#033624] ring-2 ring-[#047857]/40'
      : isFlaggedProj
        ? cfg.flaggedBorder
        : cfg.border;

  const headerClass = isFlaggedProj
    ? cfg.flaggedHeaderBg
    : data.nodeType === 'image' && !isReusedImg
      ? 'bg-slate-100 text-slate-800'
      : data.nodeType === 'invoice' && !isDupInv
        ? 'bg-slate-100 text-slate-800'
        : cfg.headerBg;

  return (
    <div
      className={`w-[232px] rounded-[4px] border bg-white text-[#092218] transition-colors ${borderClass}`}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-[#047857]" />
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-[#047857]" />

      <div className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono ${headerClass}`}>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{cfg.badge}</span>
        </span>
        {data.riskLevel && data.riskLevel !== 'Contextual' && data.riskLevel !== 'Low' ? (
          <span className="rounded-[2px] bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#991B1B]">
            {data.riskLevel}
          </span>
        ) : null}
      </div>

      <div className="p-3 space-y-1.5">
        {data.nodeType === 'image' && data.details?.thumbnailUrl ? (
          <div className="flex items-center gap-2.5">
            <img
              src={data.details.thumbnailUrl}
              width={48}
              height={36}
              alt="Evidence thumbnail"
              className="h-9 w-12 shrink-0 rounded-[2px] border border-[#DCE7E0] object-cover"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#092218] truncate">{data.label}</p>
              <p className="font-mono text-[10px] text-[#435A4F] truncate">
                pHash: {data.details?.perceptualHash || 'Pending'}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs font-bold text-[#092218] line-clamp-2">{data.label}</p>
        )}

        {data.nodeType === 'project' ? (
          <div className="space-y-0.5 text-[11px] text-[#435A4F]">
            <p className="line-clamp-1 font-medium text-[#092218]">{data.details?.name}</p>
            <p className="font-mono text-[10px]">
              {data.details?.village}, {data.details?.district} · {formatINR(data.details?.sanctionedBudget || 0)}
            </p>
            <p className="font-mono text-[10px]">
              Work {data.details?.physicalProgress ?? 0}% · {data.details?.status}
            </p>
          </div>
        ) : null}

        {data.nodeType === 'contractor' ? (
          <p className="font-mono text-[10px] text-[#435A4F]">
            {data.details?.registrationNumber || 'Unregistered'} · {data.details?.projectCount || 0} works linked
          </p>
        ) : null}

        {data.nodeType === 'invoice' ? (
          <p className="font-mono text-[10px] text-[#435A4F]">
            {data.details?.projectCount || 0} project(s) ·{' '}
            {isDupInv ? 'Duplicate invoice ID' : 'Supporting bill'}
          </p>
        ) : null}

        {data.nodeType === 'location' ? (
          <p className="font-mono text-[10px] text-[#92400E]">
            {data.details?.projectId || 'Cross-site'} · {data.details?.gpsDriftMeters ? `+${data.details.gpsDriftMeters}m offset` : 'Coordinate overlap'}
          </p>
        ) : null}

        {data.nodeType === 'expenditure' ? (
          <p className="font-mono text-[10px] text-[#991B1B]">
            Spent {data.details?.utilizationPct}% vs {Math.round(data.details?.physicalProgress || 0)}% progress
          </p>
        ) : null}
      </div>
    </div>
  );
}

const NODE_TYPES = { entityNode: GraphEntityNode };

const EDGE_COLOR = {
  image: '#DC2626',
  invoice: '#D97706',
  location: '#EA580C',
  financial: '#B91C1C',
  contractor: '#059669',
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected document file.'));
    reader.readAsDataURL(file);
  });
}

export function EvidenceIntelligenceGraphPage() {
  const { tx } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [focusProjectId, setFocusProjectId] = useState(searchParams.get('projectId') || '');
  const [selectedClusterId, setSelectedClusterId] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [signalFilter, setSignalFilter] = useState('all');

  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [selectedEdge, setSelectedEdge] = useState(null);

  const [invoiceFileMeta, setInvoiceFileMeta] = useState({ fileName: '', mimeType: '', fileDataUrl: '' });
  const [invoiceRawText, setInvoiceRawText] = useState('');

  useEffect(() => {
    const qp = searchParams.get('projectId') || '';
    if (qp && qp !== focusProjectId) {
      setFocusProjectId(qp);
    }
  }, [searchParams, focusProjectId]);

  const graphQuery = useQuery({
    queryKey: ['intelligence-graph', focusProjectId, selectedClusterId, districtFilter, signalFilter],
    queryFn: async () => {
      const params = { signalType: signalFilter };
      if (focusProjectId) params.projectId = focusProjectId;
      if (selectedClusterId) params.clusterId = selectedClusterId;
      if (districtFilter) params.district = districtFilter;
      const res = await api.get('/intelligence-graph', {
        params,
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data?.data;
    },
  });

  const projectsMetaQuery = useQuery({
    queryKey: ['projects-list-for-graph'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { limit: 50, sortBy: 'newest' } });
      return res.data?.data?.projects || [];
    },
  });

  const nodeDetailQuery = useQuery({
    queryKey: ['intelligence-graph-node', selectedNodeId],
    queryFn: async () => {
      const res = await api.get('/intelligence-graph/node', {
        params: { nodeId: selectedNodeId },
      });
      return res.data?.data;
    },
    enabled: Boolean(selectedNodeId),
  });

  const extractInvoiceMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/intelligence-graph/extract-invoice', payload, {
        timeout: AI_REQUEST_TIMEOUT_MS,
      });
      return res.data?.data;
    },
  });

  const graphData = graphQuery.data;
  const allProjects = projectsMetaQuery.data || [];

  const districts = useMemo(() => {
    return Array.from(new Set(allProjects.map((p) => p.district).filter(Boolean))).sort();
  }, [allProjects]);

  const rfNodes = useMemo(() => {
    return (graphData?.nodes || []).map((n) => ({
      id: n.id,
      type: 'entityNode',
      position: n.position || { x: 0, y: 0 },
      data: {
        ...n,
      },
      selected: n.id === selectedNodeId,
    }));
  }, [graphData?.nodes, selectedNodeId]);

  const rfEdges = useMemo(() => {
    return (graphData?.edges || []).map((e) => {
      const color = e.suspicious ? EDGE_COLOR[e.signalType] || '#DC2626' : '#059669';
      const isSelected = selectedEdge?.id === e.id;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: Boolean(e.suspicious),
        style: {
          stroke: color,
          strokeWidth: isSelected ? 3 : e.suspicious ? 2.2 : 1.4,
          strokeDasharray: e.suspicious ? undefined : '5 4',
        },
        labelStyle: {
          fill: e.suspicious ? '#7F1D1D' : '#064E3B',
          fontSize: 10,
          fontWeight: e.suspicious ? 700 : 500,
          fontFamily: 'IBM Plex Mono, monospace',
        },
        labelBgStyle: {
          fill: e.suspicious ? '#FEF2F2' : '#ECFDF5',
          fillOpacity: 0.94,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
        },
        data: e,
      };
    });
  }, [graphData?.edges, selectedEdge?.id]);

  function applyFocusProject(pid) {
    setFocusProjectId(pid);
    setSelectedClusterId('');
    setSelectedNodeId(pid ? `proj:${pid}` : '');
    setSelectedEdge(null);
    if (pid) {
      setSearchParams({ projectId: pid });
    } else {
      setSearchParams({});
    }
  }

  function applyClusterFocus(cid) {
    setSelectedClusterId(cid);
    setFocusProjectId('');
    setSelectedNodeId('');
    setSelectedEdge(null);
    setSearchParams({});
  }

  async function handleInvoiceFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setInvoiceFileMeta({
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      fileDataUrl: dataUrl,
    });
  }

  if (graphQuery.isLoading) {
    return (
      <LoadingState
        label={tx(
          'Computing cross-project NetworkX Evidence Intelligence Graph...',
          'क्रॉस-प्रोजेक्ट NetworkX साक्ष्य खुफिया ग्राफ़ तैयार किया जा रहा है...'
        )}
      />
    );
  }

  if (graphQuery.isError) {
    return (
      <ErrorState
        title="Unable to compute Evidence Intelligence Graph"
        message={getApiErrorMessage(graphQuery.error)}
        onRetry={() => graphQuery.refetch()}
      />
    );
  }

  const summary = graphData?.summary || {};
  const clusters = graphData?.clusters || [];
  const benignContractors = graphData?.benignSharedContractors || [];
  const focusDossier = graphData?.selectedFocus;
  const nodeInspection = nodeDetailQuery.data;

  return (
    <div className="space-y-6 animate-settle">
      {/* Header & Honest Analytical Guardrail */}
      <div className="border border-[#D1FAE5] surface-emerald-frost p-6 rounded-2xl space-y-4 shadow-[0_14px_34px_-22px_rgba(3,54,36,0.16)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#047857]">
              <Network className="h-4 w-4" aria-hidden="true" />
              <span>Signature Audit Intelligence · Cross-Project NetworkX Engine</span>
            </div>
            <h1 className="mt-1 font-editorial text-3xl font-semibold text-[#033624] sm:text-4xl">
              {tx('Evidence Intelligence Graph', 'साक्ष्य खुफिया ग्राफ़ नेटवर्क')}
            </h1>
            <p className="mt-1.5 text-sm text-[#435A4F] max-w-3xl">
              {tx(
                'Connects infrastructure projects, contractors, perceptual image hashes, invoices, locations, and expenditure variance into one traceable investigation network.',
                'कई परियोजनाओं, ठेकेदारों, फ़ोटो हैश, चालान संख्या, GPS स्थान और खर्च विसंगतियों को एक पारदर्शी जांच नेटवर्क में जोड़ता है।'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="rounded-full border border-[#A7F3D0] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#064E3B]">
              Engine: {graphData?.engine || 'Python + NetworkX'}
            </span>
            <button
              type="button"
              onClick={() => {
                setFocusProjectId('');
                setSelectedClusterId('');
                setDistrictFilter('');
                setSignalFilter('all');
                setSelectedNodeId('');
                setSelectedEdge(null);
                setSearchParams({});
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#033624] hover:bg-[#ECFDF5] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Network View</span>
            </button>
          </div>
        </div>

        <div className="border-t border-[#DCE7E0] pt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="graph-project-focus" className="block text-[11px] font-mono text-[#435A4F] mb-1">
                Focus Project Subgraph
              </label>
              <select
                id="graph-project-focus"
                value={focusProjectId}
                onChange={(e) => applyFocusProject(e.target.value)}
                className="rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-medium text-[#092218]"
              >
                <option value="">All Discovered Suspicious Clusters</option>
                {allProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectId} · {p.name} ({p.district})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="graph-district-filter" className="block text-[11px] font-mono text-[#435A4F] mb-1">
                District Scope
              </label>
              <select
                id="graph-district-filter"
                value={districtFilter}
                onChange={(e) => {
                  setDistrictFilter(e.target.value);
                  setSelectedClusterId('');
                }}
                className="rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-medium text-[#092218]"
              >
                <option value="">All Districts ({summary.totalProjectsAnalyzed || 0} works)</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="graph-signal-filter" className="block text-[11px] font-mono text-[#435A4F] mb-1">
                Relationship Signal
              </label>
              <select
                id="graph-signal-filter"
                value={signalFilter}
                onChange={(e) => setSignalFilter(e.target.value)}
                className="rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-medium text-[#092218]"
              >
                <option value="all">All Relationships</option>
                <option value="image">Cross-Project Image Reuse</option>
                <option value="invoice">Invoice &amp; Bill Links</option>
                <option value="location">Location &amp; GPS Drift</option>
                <option value="financial">Expenditure Variance</option>
                <option value="contractor">Contractor Context</option>
              </select>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-[4px] border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-[#92400E] max-w-md">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Shared contractors alone do not indicate irregularity. Clusters prioritize audit verification using independent evidence, invoice, and GPS signals.
            </span>
          </div>
        </div>
      </div>

      {/* Prioritized Cross-Project Suspicion Discovery (Section 6) */}
      <section className="border border-[#D1FAE5] bg-white rounded-2xl overflow-hidden shadow-[0_14px_34px_-22px_rgba(3,54,36,0.16)]">
        <div className="border-b border-emerald-950 surface-sidebar-emerald px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] text-[#6EE7B7]">
              Cross-Project Suspicion Discovery · Connected Components &amp; Multi-Signal Scoring
            </p>
            <h2 className="font-display text-lg font-bold">
              Prioritized Investigation Clusters ({clusters.length} discovered across {summary.totalProjectsAnalyzed || 0} projects)
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="rounded-full border border-emerald-700 bg-[#064E3B] px-3 py-1">
              Reused Photo Groups: {summary.crossProjectReusedImageGroups ?? 0}
            </span>
            <span className="rounded-full border border-emerald-700 bg-[#064E3B] px-3 py-1">
              Repeated Invoices: {summary.repeatedInvoiceRefs ?? 0}
            </span>
            <span className="rounded-full border border-emerald-700 bg-[#064E3B] px-3 py-1">
              GPS Mismatches: {summary.geofenceMismatchCount ?? 0}
            </span>
          </div>
        </div>

        {clusters.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No multi-project suspicion clusters under current filter"
              description="Try clearing the district/signal filter or select a single project above to inspect its entity neighborhood."
            />
          </div>
        ) : (
          <div className="divide-y divide-[#DCE7E0]">
            {clusters.map((clu) => {
              const isSelected = selectedClusterId === clu.clusterId;
              return (
                <div
                  key={clu.clusterId}
                  className={`p-5 transition-colors ${isSelected ? 'bg-[#ECFDF5]/60' : 'bg-white'}`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#033624] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 rounded-[3px]">
                          {clu.clusterId}
                        </span>
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 rounded-[3px] border ${
                            clu.suspicionScore >= 75
                              ? 'border-red-300 bg-red-50 text-[#991B1B]'
                              : 'border-amber-300 bg-amber-50 text-[#92400E]'
                          }`}
                        >
                          Cluster Score {clu.suspicionScore}/100 ({clu.riskLevel})
                        </span>
                        <span className="font-mono text-xs text-[#435A4F]">
                          Combined Sanctioned: {formatINR(clu.totalSanctionedBudget)}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-[#092218]">{clu.title}</h3>

                      <div className="flex flex-wrap gap-1.5">
                        {clu.indicators.map((ind) => (
                          <span
                            key={ind}
                            className="rounded-[3px] border border-[#DCE7E0] bg-[#F7FAF8] px-2 py-0.5 font-mono text-[11px] font-medium text-[#092218]"
                          >
                            {ind}
                          </span>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs font-semibold text-[#435A4F]">Connected works:</span>
                        {clu.projectIds.map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => applyFocusProject(pid)}
                            className={`rounded-[3px] border px-2 py-0.5 font-mono text-xs font-semibold cursor-pointer transition-colors ${
                              focusProjectId === pid
                                ? 'border-[#033624] bg-[#033624] text-white'
                                : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                            }`}
                          >
                            {pid}
                          </button>
                        ))}
                      </div>

                      <ul className="space-y-1 text-xs text-[#435A4F] pt-1">
                        {clu.whyFlagged.slice(0, 4).map((reason) => (
                          <li key={reason} className="flex items-start gap-2">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B45309] mt-0.5" aria-hidden="true" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => applyClusterFocus(isSelected ? '' : clu.clusterId)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#033624] text-white'
                          : 'bg-[#047857] text-white hover:bg-[#065F46]'
                      }`}
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isSelected ? 'Showing Cluster' : 'Isolate Cluster Graph'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {benignContractors.length > 0 ? (
          <div className="border-t border-[#DCE7E0] bg-[#F7FAF8] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#435A4F]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#047857] shrink-0" aria-hidden="true" />
              <span>
                <strong>Benign shared contractors excluded from suspicion clusters:</strong>{' '}
                {benignContractors
                  .map((b) => `${b.contractorName} (${b.projectIds.join(', ')})`)
                  .join(' · ')}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#064E3B]">No overlapping evidence/invoice alerts</span>
          </div>
        ) : null}
      </section>

      {/* Centerpiece: Interactive React Flow Canvas + Investigation Drawer */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden flex flex-col">
          <div className="border-b border-[#DCE7E0] px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F7FAF8]">
            <div>
              <h2 className="font-display text-sm font-bold text-[#092218]">
                Interactive Entity-Relationship Graph (React Flow)
              </h2>
              <p className="font-mono text-[11px] text-[#435A4F]">
                {rfNodes.length} nodes · {rfEdges.length} edges · click any node to load its MongoDB record or click an edge for its trigger reason
              </p>
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 text-[#991B1B]">
                <span className="h-2 w-2 bg-[#DC2626] rounded-[1px]" /> Reused Image
              </span>
              <span className="inline-flex items-center gap-1 text-[#92400E]">
                <span className="h-2 w-2 bg-[#D97706] rounded-[1px]" /> Invoice / Drift
              </span>
              <span className="inline-flex items-center gap-1 text-[#064E3B]">
                <span className="h-2 w-2 bg-[#059669] rounded-[1px]" /> Contractor Link
              </span>
            </div>
          </div>

          <div className="h-[600px] w-full bg-[#F7FAF8]">
            {rfNodes.length === 0 ? (
              <div className="h-full flex items-center justify-center p-6">
                <EmptyState
                  title="No graph nodes match the selected filter"
                  description="Switch Relationship Signal back to All Relationships or select another project."
                />
              </div>
            ) : (
              <ReactFlow
                nodes={rfNodes}
                edges={rfEdges}
                nodeTypes={NODE_TYPES}
                fitView
                fitViewOptions={{ padding: 0.18 }}
                minZoom={0.35}
                maxZoom={1.6}
                onNodeClick={(_event, node) => {
                  setSelectedNodeId(node.id);
                  setSelectedEdge(null);
                  if (node.id.startsWith('proj:')) {
                    setFocusProjectId(node.id.slice(5));
                  }
                }}
                onEdgeClick={(_event, edge) => {
                  setSelectedEdge(edge.data || null);
                }}
              >
                <Background color="#D1DDD6" gap={20} size={1} />
                <Controls showInteractive={false} />
                <MiniMap
                  pannable
                  zoomable
                  nodeColor={(node) => ENTITY_STYLE[node.data?.nodeType]?.minimap || '#047857'}
                />
              </ReactFlow>
            )}
          </div>
        </div>

        {/* Right: Auditor Investigation & Underlying MongoDB Record Drawer */}
        <aside className="lg:col-span-5 xl:col-span-4 border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden flex flex-col">
          <div className="border-b border-[#DCE7E0] bg-[#033624] px-4 py-3 text-white">
            <p className="font-mono text-[11px] text-[#6EE7B7]">Traceable Evidence &amp; Record Drawer</p>
            <h2 className="font-display text-sm font-bold">
              {selectedEdge
                ? `Edge Trigger: ${selectedEdge.edgeType}`
                : selectedNodeId
                  ? `Node Record: ${selectedNodeId}`
                  : focusDossier
                    ? `Focused Project: ${focusDossier.projectId}`
                    : 'Select a Node or Edge'}
            </h2>
          </div>

          <div className="p-4 space-y-5 overflow-y-auto max-h-[560px]">
            {/* 1. Selected Edge Why-Created Explanation */}
            {selectedEdge ? (
              <div className="border border-amber-300 bg-amber-50/70 p-4 rounded-[4px] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#92400E]">{selectedEdge.label}</span>
                  <span className="font-mono text-[10px] uppercase text-[#92400E]">{selectedEdge.severity}</span>
                </div>
                <p className="text-xs font-semibold text-[#092218]">Why this connection was created:</p>
                <p className="text-xs leading-relaxed text-[#435A4F]">{selectedEdge.whyCreated}</p>
              </div>
            ) : null}

            {/* 2. Clicked Node Live MongoDB Record */}
            {selectedNodeId ? (
              nodeDetailQuery.isLoading ? (
                <LoadingState label="Fetching underlying MongoDB record..." />
              ) : nodeDetailQuery.isError ? (
                <ErrorState
                  title="Could not inspect node record"
                  message={getApiErrorMessage(nodeDetailQuery.error)}
                  onRetry={() => nodeDetailQuery.refetch()}
                />
              ) : nodeInspection ? (
                <div className="space-y-4 border-b border-[#DCE7E0] pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#047857] uppercase">
                      {nodeInspection.nodeType} Record
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId('')}
                      className="text-[11px] font-medium text-[#435A4F] hover:text-[#092218] cursor-pointer"
                    >
                      Clear node
                    </button>
                  </div>

                  {nodeInspection.nodeType === 'image' ? (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#092218]">
                        Matching Photographs Across Projects ({nodeInspection.record.submissions.length})
                      </p>
                      <div className="grid gap-3">
                        {nodeInspection.record.submissions.map((sub) => (
                          <div
                            key={sub.recordId}
                            className="border border-[#DCE7E0] bg-[#F7FAF8] p-2.5 rounded-[4px] space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                to={`/workspace/projects/${sub.projectId}?tab=evidence`}
                                className="font-mono text-xs font-bold text-[#047857] hover:underline"
                              >
                                {sub.projectId}
                              </Link>
                              <span className="font-mono text-[11px] font-semibold text-[#991B1B]">
                                {sub.similarityPct}% match
                              </span>
                            </div>
                            <img
                              src={sub.imageUrl}
                              width={320}
                              height={200}
                              alt={sub.title}
                              className="h-32 w-full rounded-[2px] border border-[#DCE7E0] object-cover"
                            />
                            <p className="text-xs font-medium text-[#092218]">{sub.title}</p>
                            <p className="font-mono text-[10px] text-[#435A4F] break-all">
                              SHA-256: {sub.sha256Checksum?.slice(0, 24)}... · pHash: {sub.perceptualHash}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {nodeInspection.nodeType === 'invoice' ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-[#092218]">
                        Projects Referencing {nodeInspection.record.referenceNumber} (
                        {nodeInspection.record.distinctProjects.length})
                      </p>
                      <div className="space-y-2">
                        {nodeInspection.record.occurrences.map((occ, idx) => (
                          <div
                            key={`${occ.projectId}-${idx}`}
                            className="border border-amber-200 bg-amber-50/50 p-3 rounded-[4px] space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                to={`/workspace/projects/${occ.projectId}?tab=audit-act`}
                                className="font-mono font-bold text-[#047857] hover:underline"
                              >
                                {occ.projectId}
                              </Link>
                              <span className="font-mono text-[10px] text-[#92400E]">{occ.district}</span>
                            </div>
                            <p className="font-semibold text-[#092218]">{occ.documentTitle}</p>
                            <p className="text-[#435A4F]">{occ.contractorName}</p>
                            {occ.notes ? <p className="text-[11px] text-[#435A4F]">{occ.notes}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {nodeInspection.nodeType === 'contractor' ? (
                    <div className="space-y-2.5">
                      <p className="text-sm font-bold text-[#092218]">
                        {nodeInspection.record.contractor.name}
                      </p>
                      <p className="font-mono text-xs text-[#435A4F]">
                        Reg: {nodeInspection.record.contractor.registrationNumber || 'Pending'}
                      </p>
                      <div className="space-y-2 pt-1">
                        {nodeInspection.record.projects.map((cp) => (
                          <Link
                            key={cp.projectId}
                            to={`/workspace/projects/${cp.projectId}`}
                            className="block border border-[#DCE7E0] bg-[#F7FAF8] p-2.5 rounded-[4px] hover:border-[#047857]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-[#047857]">{cp.projectId}</span>
                              <StatusBadge status={cp.status} />
                            </div>
                            <p className="mt-1 text-xs font-medium text-[#092218]">{cp.name}</p>
                            <p className="font-mono text-[10px] text-[#435A4F]">
                              {cp.district} · {formatINR(cp.sanctionedBudget)} · {cp.physicalProgress}% done
                            </p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {nodeInspection.nodeType === 'location' ? (
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-[#092218]">
                        GPS Geofence Mismatch (+{nodeInspection.record.gpsDriftMeters} m)
                      </p>
                      <p className="text-[#435A4F]">
                        Evidence: {nodeInspection.record.evidence?.title} ({nodeInspection.record.evidence?.stage})
                      </p>
                      <p className="font-mono text-[11px] text-[#435A4F]">
                        Photo GPS: {nodeInspection.record.evidence?.fieldPhoto?.latitude},{' '}
                        {nodeInspection.record.evidence?.fieldPhoto?.longitude}
                      </p>
                      {nodeInspection.record.project ? (
                        <Link
                          to={`/workspace/projects/${nodeInspection.record.project.projectId}?tab=evidence`}
                          className="inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline"
                        >
                          <span>Inspect Photo Evidence on {nodeInspection.record.project.projectId}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  ) : null}

                  {nodeInspection.nodeType === 'expenditure' ? (
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-[#092218]">
                        {nodeInspection.record.project?.projectId} Financial-Physical Ledger
                      </p>
                      <p className="font-mono text-[11px] text-[#435A4F]">
                        Sanctioned: {formatINR(nodeInspection.record.project?.sanctionedBudget || 0)}
                      </p>
                      <p className="font-mono text-[11px] text-[#435A4F]">
                        Expenditure: {formatINR(nodeInspection.record.project?.reportedExpenditure || 0)} vs{' '}
                        {nodeInspection.record.project?.physicalProgress ?? 0}% progress
                      </p>
                      <Link
                        to={`/workspace/projects/${nodeInspection.record.project?.projectId}?tab=budget`}
                        className="inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline"
                      >
                        <span>Open Budget Tranches</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : null}

                  {nodeInspection.nodeType === 'project' ? (
                    <div className="space-y-2 text-xs">
                      <p className="text-sm font-bold text-[#092218]">
                        {nodeInspection.record.project.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#435A4F]">
                        {nodeInspection.record.project.village}, {nodeInspection.record.project.district} ·{' '}
                        {nodeInspection.record.evidences.length} evidence ·{' '}
                        {nodeInspection.record.complaints.length} complaints
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link
                          to={`/workspace/projects/${nodeInspection.record.project.projectId}`}
                          className="inline-flex items-center gap-1 rounded-[4px] bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46]"
                        >
                          <span>Open Project Record</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        <Link
                          to={`/workspace/projects/${nodeInspection.record.project.projectId}?tab=audit-act`}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#092218] hover:bg-[#F7FAF8]"
                        >
                          <span>Audit &amp; Take Action</span>
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null
            ) : null}

            {/* 3. Focused Project Dossier (Always answers Section 5 MVP checklist) */}
            {focusDossier ? (
              <div className="space-y-3.5">
                <div>
                  <p className="font-mono text-[11px] font-semibold text-[#047857]">
                    Project Detective Dossier · {focusDossier.projectId}
                  </p>
                  <p className="text-sm font-bold text-[#092218]">{focusDossier.name}</p>
                  <p className="font-mono text-[11px] text-[#435A4F]">
                    Contractor: {focusDossier.contractorName} ({focusDossier.contractorReg || 'N/A'})
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#092218] mb-1.5">
                    Connected Projects ({focusDossier.connectedProjects?.length || 0})
                  </p>
                  {(focusDossier.connectedProjects || []).length === 0 ? (
                    <p className="text-xs text-[#435A4F]">No cross-project anomaly connections detected for this work.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {focusDossier.connectedProjects.map((peer) => (
                        <button
                          key={peer.projectId}
                          type="button"
                          onClick={() => applyFocusProject(peer.projectId)}
                          className="w-full text-left border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 rounded-[4px] hover:border-[#047857] cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#047857]">{peer.projectId}</span>
                            <span className="font-mono text-[10px] text-[#435A4F]">{peer.district}</span>
                          </div>
                          <p className="text-xs text-[#092218] line-clamp-1">{peer.name}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-[#092218]">Supporting Indicators &amp; Alerts</p>
                  {[
                    ...(focusDossier.signals?.image || []).map((x) => x.whyCreated),
                    ...(focusDossier.signals?.invoice || []).map((x) => x.whyCreated),
                    ...(focusDossier.signals?.location || []).map((x) => x.whyCreated),
                    ...(focusDossier.signals?.financial || []).map((x) => x.whyCreated),
                  ].length === 0 ? (
                    <p className="text-[#435A4F]">Zero image reuse, repeated invoice, GPS drift, or spend anomalies.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {[
                        ...(focusDossier.signals?.image || []).map((x) => x.whyCreated),
                        ...(focusDossier.signals?.invoice || []).map((x) => x.whyCreated),
                        ...(focusDossier.signals?.location || []).map((x) => x.whyCreated),
                        ...(focusDossier.signals?.financial || []).map((x) => x.whyCreated),
                      ].map((reason) => (
                        <li
                          key={reason}
                          className="border border-red-200 bg-red-50/60 p-2 rounded-[4px] text-[#7F1D1D]"
                        >
                          {reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <Link
                  to={`/workspace/projects/${focusDossier.projectId}?tab=audit-act`}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] bg-[#033624] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064E3B]"
                >
                  <span>Inspect Full Project Audit &amp; Evidence</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <EmptyState
                title="No project selected"
                description="Click any cluster project button or graph node to inspect its cross-project dossier."
              />
            )}
          </div>
        </aside>
      </div>

      {/* Invoice PDF / Text OCR Extraction & Cross-Project Registry Match */}
      <section className="border border-[#DCE7E0] bg-white p-6 rounded-[4px] space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-mono text-xs text-[#047857] flex items-center gap-1.5">
              <FileSearch className="h-4 w-4" aria-hidden="true" />
              <span>Invoice Text / PDF Extraction &amp; Registry Cross-Match</span>
            </span>
            <h2 className="mt-1 font-display text-lg font-bold text-[#092218]">
              Verify Submitted Bill or PDF Against All Projects
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              setInvoiceRawText(
                'Contractor: Mewat Waterworks & Infra\nGSTIN: 08AABCM4421K1Z9\nInvoice No: INV-RJ-2026-1045\nDate: 2026-12-14\nAmount: Rs. 6,40,000.00'
              )
            }
            className="self-start rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] cursor-pointer"
          >
            Load Sample Invoice Text
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-3">
            <div>
              <label htmlFor="invoice-ocr-file" className="block text-xs font-semibold text-[#092218] mb-1">
                Upload PDF or Text Invoice (optional)
              </label>
              <label
                htmlFor="invoice-ocr-file"
                className="flex items-center gap-2 rounded-[4px] border border-dashed border-[#A7F3D0] bg-[#F7FAF8] px-4 py-2.5 text-xs text-[#064E3B] cursor-pointer hover:bg-[#ECFDF5]"
              >
                <UploadCloud className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {invoiceFileMeta.fileName || 'Choose searchable PDF or TXT invoice...'}
                </span>
                <input
                  id="invoice-ocr-file"
                  type="file"
                  accept=".pdf,.txt,.csv,.json,application/pdf,text/plain"
                  onChange={handleInvoiceFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <label htmlFor="invoice-raw-text" className="block text-xs font-semibold text-[#092218] mb-1">
                Or Paste Invoice Text / Reference Metadata
              </label>
              <textarea
                id="invoice-raw-text"
                rows={4}
                value={invoiceRawText}
                onChange={(e) => setInvoiceRawText(e.target.value)}
                placeholder="Paste contractor invoice text containing Invoice No (e.g. INV-RJ-2026-1045), GSTIN, or Rs. total..."
                className="w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-xs text-[#092218]"
              />
            </div>

            <button
              type="button"
              disabled={extractInvoiceMutation.isPending || (!invoiceRawText.trim() && !invoiceFileMeta.fileDataUrl)}
              onClick={() =>
                extractInvoiceMutation.mutate({
                  ...invoiceFileMeta,
                  rawText: invoiceRawText,
                })
              }
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-[#065F46] disabled:opacity-50 cursor-pointer"
            >
              {extractInvoiceMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Extract &amp; Cross-Check Registry</span>
            </button>
          </div>

          <div className="lg:col-span-6 border border-[#DCE7E0] bg-[#F7FAF8] p-4 rounded-[4px] space-y-3">
            {extractInvoiceMutation.isError ? (
              <ErrorState
                title="Invoice extraction failed"
                message={getApiErrorMessage(extractInvoiceMutation.error)}
              />
            ) : extractInvoiceMutation.data ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#047857]">
                    Mode: {extractInvoiceMutation.data.extractionMode}
                  </span>
                  {extractInvoiceMutation.data.duplicateFoundInRegistry ? (
                    <span className="rounded-[3px] border border-red-300 bg-red-50 px-2 py-0.5 font-mono font-bold text-[#991B1B]">
                      Repeated Invoice Match ({extractInvoiceMutation.data.crossProjectMatches.length} projects)
                    </span>
                  ) : (
                    <span className="rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono font-semibold text-[#064E3B]">
                      Unique Identifier
                    </span>
                  )}
                </div>

                {extractInvoiceMutation.data.ocrNote ? (
                  <p className="text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded-[3px]">
                    {extractInvoiceMutation.data.ocrNote}
                  </p>
                ) : null}

                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div className="bg-white border border-[#DCE7E0] p-2.5 rounded-[3px]">
                    <span className="text-[10px] text-[#435A4F] block">Primary Invoice ID</span>
                    <span className="font-bold text-[#092218]">
                      {extractInvoiceMutation.data.primaryInvoiceNumber || 'None detected'}
                    </span>
                  </div>
                  <div className="bg-white border border-[#DCE7E0] p-2.5 rounded-[3px]">
                    <span className="text-[10px] text-[#435A4F] block">GSTIN / Amount</span>
                    <span className="font-bold text-[#092218]">
                      {extractInvoiceMutation.data.gstins?.[0] || 'N/A'} ·{' '}
                      {extractInvoiceMutation.data.amountsFound?.[0] || 'N/A'}
                    </span>
                  </div>
                </div>

                {(extractInvoiceMutation.data.crossProjectMatches || []).length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#092218]">Matched Projects in Database:</p>
                    {extractInvoiceMutation.data.crossProjectMatches.map((m, idx) => (
                      <Link
                        key={`${m.projectId}-${idx}`}
                        to={`/workspace/projects/${m.projectId}?tab=audit-act`}
                        className="block border border-red-200 bg-white p-2 rounded-[3px] hover:border-red-400"
                      >
                        <span className="font-mono font-bold text-[#047857]">{m.projectId}</span> ·{' '}
                        <span className="font-medium text-[#092218]">{m.projectName}</span> ({m.district})
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-[#435A4F]">
                Upload a searchable PDF or paste invoice text on the left to extract Invoice IDs, GSTINs, and amounts via Python `pypdf` and automatically scan MongoDB across all projects for duplicate bill numbers.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
