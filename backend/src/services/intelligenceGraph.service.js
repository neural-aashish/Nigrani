import { env } from '../config/env.js';
import { AuditAction } from '../models/AuditAction.js';
import { Budget } from '../models/Budget.js';
import { Complaint } from '../models/Complaint.js';
import { Contractor } from '../models/Contractor.js';
import { GeoEvidence } from '../models/GeoEvidence.js';
import { Project } from '../models/Project.js';

const INVOICE_REF_REGEX = /\b(?:INV|BILL|VCH|TAX|MB|TR)-[A-Z0-9]{2,8}(?:-[A-Z0-9]{2,12})*\b/gi;
const LABELED_REF_REGEX =
  /(?:invoice|bill|voucher|measurement\s*book|ref(?:erence)?)\s*(?:no\.?|number|id|#|:)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{3,24})/gi;
const GSTIN_REGEX = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const AMOUNT_REGEX = /(?:₹|Rs\.?|INR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi;
const DATE_REGEX = /\b(?:\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})\b/g;

function normalizeRef(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/^[.,;:()[\]{}]+|[.,;:()[\]{}]+$/g, '');
}

function contractorKey(name, reg) {
  if (reg && reg.trim()) {
    return `reg:${reg.trim().toUpperCase()}`;
  }
  return `name:${String(name || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')}`;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function hexHammingDistance(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 64;
  try {
    const a = BigInt(`0x${hexA}`);
    const b = BigInt(`0x${hexB}`);
    let x = a ^ b;
    let count = 0;
    while (x > 0n) {
      count += Number(x & 1n);
      x >>= 1n;
    }
    return count;
  } catch {
    return 64;
  }
}

export function extractReferencesFromText(text) {
  const source = String(text || '');
  const refs = new Set();
  for (const m of source.matchAll(INVOICE_REF_REGEX)) {
    const norm = normalizeRef(m[0]);
    if (norm.length >= 4) refs.add(norm);
  }
  for (const m of source.matchAll(LABELED_REF_REGEX)) {
    const norm = normalizeRef(m[1]);
    if (norm.length >= 4 && /\d/.test(norm)) refs.add(norm);
  }
  return Array.from(refs);
}

function serializeForGraph(projects, evidences, filters = {}) {
  const serializedProjects = projects
    .slice()
    .sort((a, b) => a.projectId.localeCompare(b.projectId))
    .map((p) => {
      const [lng, lat] = p.location?.coordinates || [null, null];
      return {
        projectId: p.projectId,
        name: p.name,
        category: p.category,
        district: p.district,
        village: p.village,
        gramPanchayat: p.gramPanchayat,
        status: p.status,
        contractorName: p.contractorName || '',
        contractorReg: p.contractorDetails?.registrationNumber || '',
        sanctionedBudget: Number(p.sanctionedBudget || 0),
        fundsReleased: Number(p.fundsReleased || 0),
        reportedExpenditure: Number(p.reportedExpenditure || 0),
        physicalProgress: Number(p.physicalProgress || 0),
        latitude: lat,
        longitude: lng,
        isDemoData: Boolean(p.isDemoData),
        documents: (p.supportingDocuments || []).map((d) => ({
          documentId: String(d._id || ''),
          title: d.title || '',
          documentType: d.documentType || '',
          referenceNumber: d.referenceNumber || '',
          notes: d.notes || '',
          fileName: d.fileName || '',
          uploadedAt: d.uploadedAt ? new Date(d.uploadedAt).toISOString() : '',
        })),
      };
    });

  const serializedEvidences = evidences
    .slice()
    .sort((a, b) => String(a._id).localeCompare(String(b._id)))
    .map((ev) => ({
      recordId: String(ev._id),
      projectId: ev.projectId,
      title: ev.title || '',
      stage: ev.stage || 'During',
      imageUrl: ev.fieldPhoto?.imageUrl || '',
      sha256Checksum: ev.fieldPhoto?.sha256Checksum || '',
      perceptualHash: ev.fieldPhoto?.perceptualHash || '',
      latitude: ev.fieldPhoto?.latitude ?? null,
      longitude: ev.fieldPhoto?.longitude ?? null,
      gpsDriftMeters: ev.fieldPhoto?.gpsDriftMeters ?? null,
      capturedAt: ev.fieldPhoto?.capturedAt
        ? new Date(ev.fieldPhoto.capturedAt).toISOString()
        : '',
      verdict: ev.aiScreening?.verdict || '',
      supportingDocRef: ev.supportingDocument?.referenceNumber || '',
      supportingDocTitle: ev.supportingDocument?.title || '',
    }));

  return {
    projects: serializedProjects,
    evidences: serializedEvidences,
    focusProjectId: filters.projectId || null,
    clusterId: filters.clusterId || null,
    district: filters.district || null,
    signalType: filters.signalType || 'all',
  };
}

function buildFallbackGraphAnalysis({
  projects,
  evidences,
  focusProjectId,
  clusterId,
  district,
  signalType,
}) {
  const filteredProjects = district
    ? projects.filter((p) => p.district.toLowerCase() === district.trim().toLowerCase())
    : projects;
  const projectMap = new Map(filteredProjects.map((p) => [p.projectId, p]));
  const filteredEvidences = evidences.filter((e) => projectMap.has(e.projectId));

  const nodeRecords = new Map();
  const edgeRecords = [];
  const adj = new Map();
  const suspAdj = new Map(filteredProjects.map((p) => [p.projectId, new Set()]));
  const signals = Object.fromEntries(
    filteredProjects.map((p) => [
      p.projectId,
      { image: [], invoice: [], location: [], financial: [], contractor: [] },
    ])
  );

  function addNode(id, nodeType, label, riskLevel, details) {
    if (!nodeRecords.has(id)) {
      nodeRecords.set(id, { id, nodeType, label, riskLevel, details });
      adj.set(id, new Set());
    }
  }

  function addEdge({
    id,
    source,
    target,
    edgeType,
    signalType: sigType,
    suspicious,
    severity,
    label,
    whyCreated,
    supportingEvidence,
  }) {
    adj.get(source)?.add(target);
    adj.get(target)?.add(source);
    edgeRecords.push({
      id,
      source,
      target,
      edgeType,
      signalType: sigType,
      suspicious,
      severity,
      label,
      whyCreated,
      supportingEvidence,
    });
  }

  const contractorGroups = new Map();
  for (const p of filteredProjects) {
    addNode(`proj:${p.projectId}`, 'project', p.projectId, p.status === 'Flagged for Review' ? 'High' : 'Low', p);
    if (p.contractorName) {
      const ck = contractorKey(p.contractorName, p.contractorReg);
      const list = contractorGroups.get(ck) || [];
      list.push(p);
      contractorGroups.set(ck, list);
    }
  }

  for (const [ck, cProjects] of contractorGroups.entries()) {
    const first = cProjects[0];
    const cid = `ctr:${ck}`;
    addNode(cid, 'contractor', first.contractorName, 'Contextual', {
      contractorKey: ck,
      name: first.contractorName,
      registrationNumber: first.contractorReg,
      projectCount: cProjects.length,
      projectIds: cProjects.map((x) => x.projectId),
      note: 'Shared contractor relationship is organizational context and not proof of irregularity on its own.',
    });
    for (const cp of cProjects) {
      addEdge({
        id: `edge:ctr:${ck}->${cp.projectId}`,
        source: cid,
        target: `proj:${cp.projectId}`,
        edgeType: 'WORKED_ON',
        signalType: 'contractor',
        suspicious: false,
        severity: 'neutral',
        label: 'WORKED_ON',
        whyCreated: `${first.contractorName} (${first.contractorReg || 'Reg pending'}) is assigned contractor for ${cp.projectId} (${cp.village}, ${cp.district}).`,
        supportingEvidence: { contractorReg: first.contractorReg, totalContractorProjects: cProjects.length },
      });
      if (cProjects.length >= 2) {
        signals[cp.projectId].contractor.push({
          contractorName: first.contractorName,
          registrationNumber: first.contractorReg,
          peerProjects: cProjects.filter((x) => x.projectId !== cp.projectId).map((x) => x.projectId),
          note: 'Shared contractor context — review alongside independent evidence/invoice indicators.',
        });
      }
    }
  }

  // Image similarity clustering (SHA-256 + Hamming <= 8)
  const n = filteredEvidences.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const pairMeta = new Map();
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const ei = filteredEvidences[i];
      const ej = filteredEvidences[j];
      if (ei.sha256Checksum && ej.sha256Checksum && ei.sha256Checksum.toLowerCase() === ej.sha256Checksum.toLowerCase()) {
        const ra = find(i);
        const rb = find(j);
        if (ra !== rb) parent[rb] = ra;
        pairMeta.set(`${i}:${j}`, { matchType: 'exact_sha256', dist: 0, sim: 100 });
        continue;
      }
      const dist = hexHammingDistance(ei.perceptualHash, ej.perceptualHash);
      if (dist <= 8) {
        const ra = find(i);
        const rb = find(j);
        if (ra !== rb) parent[rb] = ra;
        const sim = Math.round((1 - dist / 64) * 1000) / 10;
        pairMeta.set(`${i}:${j}`, { matchType: 'perceptual_phash', dist, sim });
      }
    }
  }

  const imgGroups = new Map();
  for (let i = 0; i < n; i += 1) {
    const r = find(i);
    const arr = imgGroups.get(r) || [];
    arr.push(i);
    imgGroups.set(r, arr);
  }

  let imgIdx = 0;
  let reusedImageGroups = 0;
  for (const idxs of imgGroups.values()) {
    imgIdx += 1;
    const members = idxs.map((i) => filteredEvidences[i]);
    const distinctProjects = Array.from(new Set(members.map((m) => m.projectId))).sort();
    const isReuse = distinctProjects.length >= 2;
    if (isReuse) reusedImageGroups += 1;
    if (!isReuse && !(focusProjectId && distinctProjects.includes(focusProjectId))) continue;

    let bestSim = 100;
    let bestDist = 0;
    let matchType = 'unique';
    if (idxs.length > 1) {
      const metas = [];
      for (let a = 0; a < idxs.length; a += 1) {
        for (let b = a + 1; b < idxs.length; b += 1) {
          const meta = pairMeta.get(`${Math.min(idxs[a], idxs[b])}:${Math.max(idxs[a], idxs[b])}`);
          if (meta) metas.push(meta);
        }
      }
      if (metas.length > 0) {
        bestSim = Math.min(...metas.map((m) => m.sim));
        bestDist = Math.max(...metas.map((m) => m.dist));
        matchType = metas.every((m) => m.matchType === 'exact_sha256') ? 'exact_sha256' : 'perceptual_phash';
      }
    }

    const primary = members[0];
    const slug = (primary.perceptualHash || primary.sha256Checksum?.slice(0, 12) || `img${imgIdx}`).toLowerCase();
    const imgNodeId = `img:${slug}`;
    const clusterPayload = {
      clusterKey: `IMG-${String(imgIdx).padStart(3, '0')}`,
      nodeId: imgNodeId,
      sha256: primary.sha256Checksum,
      perceptualHash: primary.perceptualHash,
      thumbnailUrl: primary.imageUrl,
      matchType,
      similarityPct: bestSim,
      hammingDistance: bestDist,
      distinctProjects,
      isCrossProjectReuse: isReuse,
      submissions: members,
    };

    addNode(
      imgNodeId,
      'image',
      isReuse ? `Reused Photo (${bestSim}%)` : `Photo IMG-${String(imgIdx).padStart(3, '0')}`,
      isReuse ? 'Critical' : 'Low',
      clusterPayload
    );

    const seenP = new Set();
    for (const sub of members) {
      if (seenP.has(sub.projectId)) continue;
      seenP.add(sub.projectId);
      const others = distinctProjects.filter((x) => x !== sub.projectId);
      if (isReuse) {
        const why = `Image match (${bestSim}% via ${matchType}, Hamming distance ${bestDist}) connects ${sub.projectId} with ${others.join(', ')}.`;
        addEdge({
          id: `edge:${imgNodeId}->${sub.projectId}`,
          source: imgNodeId,
          target: `proj:${sub.projectId}`,
          edgeType: 'REUSED_ACROSS',
          signalType: 'image',
          suspicious: true,
          severity: 'Critical',
          label: `REUSED_PHOTO · ${bestSim}%`,
          whyCreated: why,
          supportingEvidence: clusterPayload,
        });
        signals[sub.projectId].image.push({
          clusterKey: clusterPayload.clusterKey,
          matchType,
          similarityPct: bestSim,
          hammingDistance: bestDist,
          matchedProjects: others,
          submissions: members,
          whyCreated: why,
        });
      } else {
        addEdge({
          id: `edge:${imgNodeId}->${sub.projectId}`,
          source: imgNodeId,
          target: `proj:${sub.projectId}`,
          edgeType: 'SUBMITTED_FOR',
          signalType: 'image',
          suspicious: false,
          severity: 'neutral',
          label: 'SUBMITTED_FOR',
          whyCreated: `Evidence capture ${sub.recordId} (${sub.stage}) submitted for ${sub.projectId}.`,
          supportingEvidence: sub,
        });
      }
    }
    if (isReuse) {
      for (let a = 0; a < distinctProjects.length; a += 1) {
        for (let b = a + 1; b < distinctProjects.length; b += 1) {
          suspAdj.get(distinctProjects[a])?.add(distinctProjects[b]);
          suspAdj.get(distinctProjects[b])?.add(distinctProjects[a]);
        }
      }
    }
  }

  // Invoice ref analysis
  const invoiceMap = new Map();
  for (const p of filteredProjects) {
    for (const doc of p.documents) {
      const refs = new Set();
      const explicit = normalizeRef(doc.referenceNumber);
      if (explicit.length >= 4) refs.add(explicit);
      for (const extracted of extractReferencesFromText(`${doc.title} ${doc.notes} ${doc.fileName}`)) {
        refs.add(extracted);
      }
      for (const ref of refs) {
        const list = invoiceMap.get(ref) || [];
        list.push({
          projectId: p.projectId,
          projectName: p.name,
          contractorName: p.contractorName,
          contractorReg: p.contractorReg,
          documentId: doc.documentId,
          title: doc.title,
          documentType: doc.documentType,
          referenceNumber: ref,
          notes: doc.notes,
          uploadedAt: doc.uploadedAt,
        });
        invoiceMap.set(ref, list);
      }
    }
  }

  for (const ev of filteredEvidences) {
    if (!ev.supportingDocRef) continue;
    const ref = normalizeRef(ev.supportingDocRef);
    if (ref.length < 4) continue;
    const list = invoiceMap.get(ref) || [];
    if (!list.some((x) => x.projectId === ev.projectId)) {
      const p = projectMap.get(ev.projectId);
      list.push({
        projectId: ev.projectId,
        projectName: p.name,
        contractorName: p.contractorName,
        contractorReg: p.contractorReg,
        documentId: ev.recordId,
        title: ev.supportingDocTitle || ev.title,
        documentType: 'Evidence Supporting Bill',
        referenceNumber: ref,
        notes: '',
        uploadedAt: ev.capturedAt,
      });
      invoiceMap.set(ref, list);
    }
  }

  let repeatedInvoiceRefs = 0;
  for (const [ref, occs] of invoiceMap.entries()) {
    const distinctPids = Array.from(new Set(occs.map((o) => o.projectId))).sort();
    const isDup = distinctPids.length >= 2;
    if (isDup) repeatedInvoiceRefs += 1;
    if (!isDup && !(focusProjectId && distinctPids.includes(focusProjectId))) continue;

    const invId = `inv:${ref}`;
    addNode(invId, 'invoice', ref, isDup ? 'High' : 'Low', {
      referenceNumber: ref,
      isRepeatedAcrossProjects: isDup,
      projectCount: distinctPids.length,
      projects: distinctPids,
      occurrences: occs,
    });

    const linkedCtr = new Set();
    for (const pid of distinctPids) {
      const p = projectMap.get(pid);
      const others = distinctPids.filter((x) => x !== pid);
      if (isDup) {
        const why = `Invoice/reference identifier ${ref} appears across multiple projects: ${pid} and ${others.join(', ')}.`;
        addEdge({
          id: `edge:${invId}->${pid}`,
          source: invId,
          target: `proj:${pid}`,
          edgeType: 'REPEATED_INVOICE',
          signalType: 'invoice',
          suspicious: true,
          severity: 'High',
          label: `MATCHING_INVOICE · ${ref}`,
          whyCreated: why,
          supportingEvidence: { referenceNumber: ref, matchedProjects: others, documents: occs },
        });
        signals[pid].invoice.push({
          referenceNumber: ref,
          isRepeated: true,
          matchedProjects: others,
          documents: occs,
          whyCreated: why,
        });
      } else {
        addEdge({
          id: `edge:${invId}->${pid}`,
          source: invId,
          target: `proj:${pid}`,
          edgeType: 'BILLED_TO',
          signalType: 'invoice',
          suspicious: false,
          severity: 'neutral',
          label: `DOC · ${ref}`,
          whyCreated: `Supporting document reference ${ref} recorded on ${pid}.`,
          supportingEvidence: { referenceNumber: ref, documents: occs },
        });
      }
      if (p.contractorName) {
        const ck = contractorKey(p.contractorName, p.contractorReg);
        if (!linkedCtr.has(ck)) {
          linkedCtr.add(ck);
          addEdge({
            id: `edge:${invId}->ctr:${ck}`,
            source: invId,
            target: `ctr:${ck}`,
            edgeType: 'LINKED_TO_CONTRACTOR',
            signalType: 'invoice',
            suspicious: false,
            severity: 'neutral',
            label: 'ISSUED_UNDER',
            whyCreated: `Document ${ref} filed under project executed by ${p.contractorName}.`,
            supportingEvidence: { contractorName: p.contractorName, referenceNumber: ref },
          });
        }
      }
    }

    if (isDup) {
      for (let a = 0; a < distinctPids.length; a += 1) {
        for (let b = a + 1; b < distinctPids.length; b += 1) {
          suspAdj.get(distinctPids[a])?.add(distinctPids[b]);
          suspAdj.get(distinctPids[b])?.add(distinctPids[a]);
        }
      }
    }
  }

  // Location & expenditure checks
  for (const ev of filteredEvidences) {
    const p = projectMap.get(ev.projectId);
    let drift = ev.gpsDriftMeters;
    if (drift == null && ev.latitude != null && ev.longitude != null && p.latitude != null && p.longitude != null) {
      drift = haversineMeters(p.latitude, p.longitude, ev.latitude, ev.longitude);
    }
    if (drift != null && drift > 100) {
      const locId = `loc:${ev.recordId}`;
      const why = `Evidence ${ev.recordId} submitted for ${ev.projectId} (${p.village}) was captured ${drift} m from registered project coordinates (>100 m threshold).`;
      addNode(locId, 'location', `GPS Drift +${Math.round(drift)}m`, 'High', {
        recordId: ev.recordId,
        projectId: ev.projectId,
        gpsDriftMeters: drift,
        photoLat: ev.latitude,
        photoLng: ev.longitude,
        projectLat: p.latitude,
        projectLng: p.longitude,
        village: p.village,
        district: p.district,
      });
      addEdge({
        id: `edge:${locId}->${ev.projectId}`,
        source: locId,
        target: `proj:${ev.projectId}`,
        edgeType: 'GEOFENCE_MISMATCH',
        signalType: 'location',
        suspicious: true,
        severity: 'High',
        label: `DRIFT +${Math.round(drift)}m`,
        whyCreated: why,
        supportingEvidence: { gpsDriftMeters: drift, recordId: ev.recordId },
      });
      signals[ev.projectId].location.push({
        type: 'geofence_mismatch',
        recordId: ev.recordId,
        gpsDriftMeters: drift,
        photoLat: ev.latitude,
        photoLng: ev.longitude,
        whyCreated: why,
      });
    }
  }

  for (const p of filteredProjects) {
    const utilPct = p.sanctionedBudget > 0 ? Math.round((p.reportedExpenditure / p.sanctionedBudget) * 1000) / 10 : 0;
    const gapPct = Math.round((utilPct - (p.physicalProgress || 0)) * 10) / 10;
    const overrun = p.sanctionedBudget > 0 && p.reportedExpenditure > p.sanctionedBudget;
    const releaseOverrun = p.fundsReleased > 0 && p.reportedExpenditure > p.fundsReleased;
    if (overrun || releaseOverrun || gapPct >= 25) {
      const expId = `exp:${p.projectId}`;
      const why = `${p.projectId} reports ${utilPct}% budget utilization (₹${Math.round(p.reportedExpenditure).toLocaleString('en-IN')}) against ${Math.round(p.physicalProgress)}% physical progress (+${gapPct} pt variance).`;
      addNode(expId, 'expenditure', gapPct >= 25 ? `Spend ${utilPct}% vs ${Math.round(p.physicalProgress)}% Work` : 'Budget Overrun', gapPct >= 40 || overrun ? 'Critical' : 'High', {
        projectId: p.projectId,
        sanctionedBudget: p.sanctionedBudget,
        fundsReleased: p.fundsReleased,
        reportedExpenditure: p.reportedExpenditure,
        utilizationPct: utilPct,
        physicalProgress: p.physicalProgress,
        gapPct,
      });
      addEdge({
        id: `edge:${expId}->${p.projectId}`,
        source: expId,
        target: `proj:${p.projectId}`,
        edgeType: 'SPEND_VARIANCE',
        signalType: 'financial',
        suspicious: true,
        severity: 'High',
        label: `VARIANCE +${gapPct} pts`,
        whyCreated: why,
        supportingEvidence: { utilizationPct: utilPct, physicalProgress: p.physicalProgress, gapPct },
      });
      signals[p.projectId].financial.push({
        utilizationPct: utilPct,
        physicalProgress: p.physicalProgress,
        gapPct,
        whyCreated: why,
      });
    }
  }

  const hasAnomaly = (pid) => {
    const s = signals[pid];
    return Boolean(s.image.length || s.invoice.length || s.location.length || s.financial.length);
  };

  const benignSharedContractors = [];
  for (const [, cProjects] of contractorGroups.entries()) {
    if (cProjects.length < 2) continue;
    if (cProjects.some((cp) => hasAnomaly(cp.projectId))) {
      for (let i = 0; i < cProjects.length; i += 1) {
        for (let j = i + 1; j < cProjects.length; j += 1) {
          if (hasAnomaly(cProjects[i].projectId) || hasAnomaly(cProjects[j].projectId)) {
            suspAdj.get(cProjects[i].projectId)?.add(cProjects[j].projectId);
            suspAdj.get(cProjects[j].projectId)?.add(cProjects[i].projectId);
          }
        }
      }
    } else {
      benignSharedContractors.push({
        contractorName: cProjects[0].contractorName,
        registrationNumber: cProjects[0].contractorReg,
        projectIds: cProjects.map((cp) => cp.projectId),
        note: 'Multiple works assigned without duplicate images, repeated invoices, GPS drift, or spend variance.',
      });
    }
  }

  // Connected components
  const visited = new Set();
  const clusters = [];
  for (const p of filteredProjects) {
    if (visited.has(p.projectId)) continue;
    const stack = [p.projectId];
    const comp = [];
    visited.add(p.projectId);
    while (stack.length > 0) {
      const cur = stack.pop();
      comp.push(cur);
      for (const nxt of suspAdj.get(cur) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          stack.push(nxt);
        }
      }
    }
    if (comp.length < 2 || !comp.some((pid) => hasAnomaly(pid))) continue;
    comp.sort();
    const hasImg = comp.some((pid) => signals[pid].image.length > 0);
    const hasInv = comp.some((pid) => signals[pid].invoice.length > 0);
    const hasLoc = comp.some((pid) => signals[pid].location.length > 0);
    const hasFin = comp.some((pid) => signals[pid].financial.length > 0);
    const hasCtr = comp.some((pid) => signals[pid].contractor.length > 0);
    let score = (hasImg ? 32 : 0) + (hasInv ? 28 : 0) + (hasLoc ? 18 : 0) + (hasFin ? 14 : 0) + (hasCtr ? 8 : 0);
    score = Math.min(100, score);
    const indicators = [];
    if (hasImg) indicators.push('Cross-Project Photo Reuse');
    if (hasInv) indicators.push('Repeated Invoice Identifier');
    if (hasLoc) indicators.push('Geofence / Location Anomaly');
    if (hasFin) indicators.push('Expenditure-Progress Variance');
    if (hasCtr) indicators.push('Shared Contractor Chain');
    const districts = Array.from(new Set(comp.map((pid) => projectMap.get(pid).district).filter(Boolean))).sort();
    const whyFlagged = [];
    for (const pid of comp) {
      for (const s of [...signals[pid].image, ...signals[pid].invoice, ...signals[pid].location, ...signals[pid].financial]) {
        if (s.whyCreated && !whyFlagged.includes(s.whyCreated)) whyFlagged.push(s.whyCreated);
      }
    }
    clusters.push({
      clusterId: `CLU-0${clusters.length + 1}`,
      title: `${districts.join('–') || 'Cross-District'} Evidence & Contractor Network (${comp.length} projects)`,
      projectIds: comp,
      districts,
      suspicionScore: score,
      riskLevel: score >= 75 ? 'Critical' : score >= 50 ? 'High' : 'Moderate',
      signalFlags: {
        imageReuse: hasImg,
        repeatedInvoice: hasInv,
        locationAnomaly: hasLoc,
        financialVariance: hasFin,
        sharedContractor: hasCtr,
      },
      indicators,
      totalSanctionedBudget: comp.reduce((acc, pid) => acc + projectMap.get(pid).sanctionedBudget, 0),
      totalReportedExpenditure: comp.reduce((acc, pid) => acc + projectMap.get(pid).reportedExpenditure, 0),
      whyFlagged: whyFlagged.slice(0, 10),
      recommendedAction:
        'Order joint audit inspection across linked projects: cross-verify site photographs, original GST invoices, and GPS boundaries before releasing pending tranches.',
    });
  }

  clusters.sort((a, b) => b.suspicionScore - a.suspicionScore || b.projectIds.length - a.projectIds.length);
  clusters.forEach((c, idx) => {
    c.clusterId = `CLU-${String(idx + 1).padStart(2, '0')}`;
  });

  // Subgraph filtering
  const selectedCluster = clusterId ? clusters.find((c) => c.clusterId === clusterId) : null;
  let allowedNodeIds = null;
  if (focusProjectId && nodeRecords.has(`proj:${focusProjectId}`)) {
    const start = `proj:${focusProjectId}`;
    const set = new Set([start]);
    for (const n1 of adj.get(start) || []) {
      set.add(n1);
      for (const n2 of adj.get(n1) || []) {
        set.add(n2);
      }
    }
    allowedNodeIds = set;
  } else if (selectedCluster || clusters.length > 0) {
    const sourceClusters = selectedCluster ? [selectedCluster] : clusters;
    const set = new Set();
    for (const clu of sourceClusters) {
      for (const pid of clu.projectIds) {
        const pnid = `proj:${pid}`;
        if (nodeRecords.has(pnid)) {
          set.add(pnid);
          for (const nb of adj.get(pnid) || []) set.add(nb);
        }
      }
    }
    allowedNodeIds = set;
  }

  let filteredEdges = allowedNodeIds
    ? edgeRecords.filter((e) => allowedNodeIds.has(e.source) && allowedNodeIds.has(e.target))
    : edgeRecords;
  if (signalType && signalType !== 'all') {
    filteredEdges = filteredEdges.filter((e) => e.signalType === signalType);
  }
  const connectedIds = new Set();
  for (const e of filteredEdges) {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  }
  if (focusProjectId && nodeRecords.has(`proj:${focusProjectId}`)) {
    connectedIds.add(`proj:${focusProjectId}`);
  }
  const filteredNodes = Array.from(nodeRecords.values()).filter((nd) => connectedIds.has(nd.id));

  const tierOrder = ['contractor', 'project', 'image', 'invoice', 'location', 'expenditure'];
  const colX = { contractor: 20, project: 350, image: 720, invoice: 1090, location: 720, expenditure: 1090 };
  const rowOffsets = { location: 280, expenditure: 280 };
  const colY = {};
  const positionedNodes = [];
  for (const t of tierOrder) {
    const items = filteredNodes.filter((nd) => nd.nodeType === t).sort((a, b) => a.label.localeCompare(b.label));
    const x = colX[t];
    colY[x] = colY[x] ?? 40;
    if (rowOffsets[t] && colY[x] < rowOffsets[t]) colY[x] = rowOffsets[t];
    for (const item of items) {
      positionedNodes.push({ ...item, position: { x, y: colY[x] } });
      colY[x] += 132;
    }
  }

  const focusPid = focusProjectId || clusters[0]?.projectIds?.[0] || null;
  const focusProject = focusPid ? projectMap.get(focusPid) : null;
  const peerConnections = [];
  if (focusProject) {
    const seen = new Set();
    for (const clu of clusters) {
      if (clu.projectIds.includes(focusPid)) {
        for (const peerId of clu.projectIds) {
          if (peerId !== focusPid && !seen.has(peerId)) {
            seen.add(peerId);
            const peerP = projectMap.get(peerId);
            peerConnections.push({
              projectId: peerId,
              name: peerP.name,
              district: peerP.district,
              status: peerP.status,
              sanctionedBudget: peerP.sanctionedBudget,
              clusterId: clu.clusterId,
            });
          }
        }
      }
    }
  }

  return {
    success: true,
    engine: 'backend-fallback (JS Graph Engine)',
    summary: {
      totalProjectsAnalyzed: filteredProjects.length,
      totalEvidenceAnalyzed: filteredEvidences.length,
      suspiciousClustersCount: clusters.length,
      crossProjectReusedImageGroups: reusedImageGroups,
      repeatedInvoiceRefs,
      geofenceMismatchCount: Object.values(signals).reduce((s, x) => s + x.location.length, 0),
      benignSharedContractorsCount: benignSharedContractors.length,
      graphNodesCount: positionedNodes.length,
      graphEdgesCount: filteredEdges.length,
    },
    clusters,
    benignSharedContractors,
    bridgeEntities: [],
    selectedFocus: focusProject
      ? {
          projectId: focusProject.projectId,
          name: focusProject.name,
          district: focusProject.district,
          village: focusProject.village,
          status: focusProject.status,
          contractorName: focusProject.contractorName,
          contractorReg: focusProject.contractorReg,
          sanctionedBudget: focusProject.sanctionedBudget,
          fundsReleased: focusProject.fundsReleased,
          reportedExpenditure: focusProject.reportedExpenditure,
          physicalProgress: focusProject.physicalProgress,
          connectedProjects: peerConnections,
          signals: signals[focusProject.projectId],
        }
      : null,
    nodes: positionedNodes,
    edges: filteredEdges,
    note:
      'Graph indicators connect related evidence, invoices, locations, and contractors for auditor review; a shared contractor or visual match alone does not establish corruption.',
  };
}

export async function runIntelligenceGraphAnalysis(filters = {}) {
  const [projects, evidences] = await Promise.all([
    Project.find({})
      .select(
        'projectId name category department district block gramPanchayat village exactLocation status contractor contractorName contractorDetails sanctionedBudget fundsReleased reportedExpenditure physicalProgress location supportingDocuments isDemoData'
      )
      .lean(),
    GeoEvidence.find({}).lean(),
  ]);

  const payload = serializeForGraph(projects, evidences, filters);

  if (env.AI_SERVICE_URL) {
    const controller = new AbortController();
    const timeoutMs = env.NODE_ENV === 'production' ? 35000 : 12000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (env.AI_SERVICE_API_KEY) {
        headers['X-AI-Service-Key'] = env.AI_SERVICE_API_KEY;
      }
      const response = await fetch(
        `${env.AI_SERVICE_URL.replace(/\/+$/, '')}/analyze-intelligence-graph`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        }
      );
      if (response.ok) {
        const aiResult = await response.json();
        if (aiResult?.success) {
          return aiResult;
        }
      }
    } catch {
      // Fallback transparently to JS graph computation if Python service is waking/offline
    } finally {
      clearTimeout(timer);
    }
  }

  return buildFallbackGraphAnalysis(payload);
}

export async function inspectGraphNodeRecord(nodeId) {
  const id = String(nodeId || '').trim();
  const [projects, evidences] = await Promise.all([
    Project.find({})
      .select(
        'projectId name category department district block gramPanchayat village exactLocation status contractor contractorName contractorDetails sanctionedBudget fundsReleased reportedExpenditure physicalProgress location supportingDocuments isDemoData'
      )
      .lean(),
    GeoEvidence.find({}).lean(),
  ]);

  if (id.startsWith('proj:')) {
    const projectId = id.slice(5);
    const project = projects.find((p) => p.projectId === projectId);
    if (!project) return null;
    const [budget, complaints, auditActions] = await Promise.all([
      Budget.findOne({ projectId: project._id }).lean(),
      Complaint.find({ projectId }).sort({ createdAt: -1 }).lean(),
      AuditAction.find({ projectId }).sort({ createdAt: -1 }).lean(),
    ]);
    const projEvidences = evidences.filter((e) => e.projectId === projectId);
    return {
      nodeId: id,
      nodeType: 'project',
      record: {
        project,
        budget,
        evidences: projEvidences,
        complaints,
        auditActions,
      },
    };
  }

  if (id.startsWith('ctr:')) {
    const ck = id.slice(4);
    const matchingProjects = projects.filter(
      (p) => contractorKey(p.contractorName, p.contractorDetails?.registrationNumber) === ck
    );
    if (matchingProjects.length === 0) return null;
    const regNum = matchingProjects[0].contractorDetails?.registrationNumber || '';
    const contractorDoc = regNum
      ? await Contractor.findOne({ registrationNumber: regNum }).lean()
      : null;
    return {
      nodeId: id,
      nodeType: 'contractor',
      record: {
        contractor: contractorDoc || {
          name: matchingProjects[0].contractorName,
          registrationNumber: regNum,
        },
        projects: matchingProjects.map((p) => ({
          projectId: p.projectId,
          name: p.name,
          district: p.district,
          village: p.village,
          status: p.status,
          sanctionedBudget: p.sanctionedBudget,
          reportedExpenditure: p.reportedExpenditure,
          physicalProgress: p.physicalProgress,
        })),
      },
    };
  }

  if (id.startsWith('img:')) {
    const slug = id.slice(4).toLowerCase();
    const anchor = evidences.find(
      (e) =>
        e.fieldPhoto?.perceptualHash?.toLowerCase() === slug ||
        e.fieldPhoto?.sha256Checksum?.slice(0, 12).toLowerCase() === slug
    );
    if (!anchor) return null;
    const matching = evidences.filter((e) => {
      if (
        anchor.fieldPhoto?.sha256Checksum &&
        e.fieldPhoto?.sha256Checksum?.toLowerCase() === anchor.fieldPhoto.sha256Checksum.toLowerCase()
      ) {
        return true;
      }
      return (
        hexHammingDistance(anchor.fieldPhoto?.perceptualHash, e.fieldPhoto?.perceptualHash) <= 8
      );
    });
    const projLookup = new Map(projects.map((p) => [p.projectId, p]));
    return {
      nodeId: id,
      nodeType: 'image',
      record: {
        perceptualHash: anchor.fieldPhoto?.perceptualHash || '',
        sha256Checksum: anchor.fieldPhoto?.sha256Checksum || '',
        submissions: matching.map((m) => ({
          recordId: String(m._id),
          projectId: m.projectId,
          projectName: projLookup.get(m.projectId)?.name || '',
          contractorName: projLookup.get(m.projectId)?.contractorName || '',
          title: m.title,
          stage: m.stage,
          imageUrl: m.fieldPhoto?.imageUrl || '',
          sha256Checksum: m.fieldPhoto?.sha256Checksum || '',
          perceptualHash: m.fieldPhoto?.perceptualHash || '',
          gpsDriftMeters: m.fieldPhoto?.gpsDriftMeters ?? null,
          capturedAt: m.fieldPhoto?.capturedAt || m.createdAt,
          auditorReview: m.auditorReview || null,
          similarityPct:
            m.fieldPhoto?.sha256Checksum?.toLowerCase() === anchor.fieldPhoto?.sha256Checksum?.toLowerCase()
              ? 100
              : Math.round(
                  (1 - hexHammingDistance(anchor.fieldPhoto?.perceptualHash, m.fieldPhoto?.perceptualHash) / 64) *
                    1000
                ) / 10,
        })),
      },
    };
  }

  if (id.startsWith('inv:')) {
    const refTarget = normalizeRef(id.slice(4));
    const matches = [];
    for (const p of projects) {
      for (const doc of p.supportingDocuments || []) {
        const refs = new Set([
          normalizeRef(doc.referenceNumber),
          ...extractReferencesFromText(`${doc.title} ${doc.notes} ${doc.fileName}`),
        ]);
        if (refs.has(refTarget)) {
          matches.push({
            projectId: p.projectId,
            projectName: p.name,
            district: p.district,
            contractorName: p.contractorName,
            contractorReg: p.contractorDetails?.registrationNumber || '',
            documentTitle: doc.title,
            documentType: doc.documentType,
            referenceNumber: refTarget,
            notes: doc.notes,
            uploadedAt: doc.uploadedAt,
          });
        }
      }
    }
    for (const ev of evidences) {
      if (normalizeRef(ev.supportingDocument?.referenceNumber) === refTarget) {
        const p = projects.find((x) => x.projectId === ev.projectId);
        if (!matches.some((m) => m.projectId === ev.projectId && m.documentTitle === (ev.supportingDocument?.title || ev.title))) {
          matches.push({
            projectId: ev.projectId,
            projectName: p?.name || '',
            district: p?.district || '',
            contractorName: p?.contractorName || '',
            contractorReg: p?.contractorDetails?.registrationNumber || '',
            documentTitle: ev.supportingDocument?.title || ev.title,
            documentType: ev.supportingDocument?.documentType || 'Evidence Bill',
            referenceNumber: refTarget,
            notes: '',
            uploadedAt: ev.createdAt,
          });
        }
      }
    }
    if (matches.length === 0) return null;
    return {
      nodeId: id,
      nodeType: 'invoice',
      record: {
        referenceNumber: refTarget,
        distinctProjects: Array.from(new Set(matches.map((m) => m.projectId))),
        occurrences: matches,
      },
    };
  }

  if (id.startsWith('loc:')) {
    const recId = id.slice(4);
    const ev = evidences.find((e) => String(e._id) === recId);
    if (!ev) return null;
    const project = projects.find((p) => p.projectId === ev.projectId);
    return {
      nodeId: id,
      nodeType: 'location',
      record: {
        evidence: ev,
        project: project || null,
        gpsDriftMeters: ev.fieldPhoto?.gpsDriftMeters ?? null,
      },
    };
  }

  if (id.startsWith('exp:')) {
    const projectId = id.slice(4);
    const project = projects.find((p) => p.projectId === projectId);
    if (!project) return null;
    const budget = await Budget.findOne({ projectId: project._id }).lean();
    return {
      nodeId: id,
      nodeType: 'expenditure',
      record: {
        project,
        budget,
      },
    };
  }

  return null;
}

export async function extractAndMatchInvoice(body) {
  let extracted = null;

  if (env.AI_SERVICE_URL) {
    const controller = new AbortController();
    const timeoutMs = env.NODE_ENV === 'production' ? 25000 : 8000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (env.AI_SERVICE_API_KEY) {
        headers['X-AI-Service-Key'] = env.AI_SERVICE_API_KEY;
      }
      const response = await fetch(`${env.AI_SERVICE_URL.replace(/\/+$/, '')}/extract-invoice`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          file_name: body.fileName || '',
          mime_type: body.mimeType || '',
          file_data_url: body.fileDataUrl || '',
          raw_text: body.rawText || '',
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        extracted = await response.json();
      }
    } catch {
      // Fallback transparently below
    } finally {
      clearTimeout(timer);
    }
  }

  if (!extracted) {
    const combined = `${body.rawText || ''}\n${body.fileName || ''}`;
    const refs = extractReferencesFromText(combined);
    const gstins = Array.from(new Set(combined.toUpperCase().match(GSTIN_REGEX) || []));
    const amounts = Array.from(combined.matchAll(AMOUNT_REGEX)).map((m) => m[1]);
    const dates = Array.from(new Set(combined.match(DATE_REGEX) || []));
    extracted = {
      success: true,
      extractionMode: 'backend-regex-fallback',
      ocrNote:
        body.mimeType?.startsWith('image/')
          ? 'Raster OCR requires searchable PDF or text metadata when AI PDF parser is unavailable.'
          : '',
      extractedTextPreview: combined.slice(0, 500).trim(),
      invoiceNumbers: refs,
      primaryInvoiceNumber: refs[0] || '',
      gstins,
      amountsFound: amounts,
      datesFound: dates,
    };
  }

  const normalizedExtracted = new Set((extracted.invoiceNumbers || []).map(normalizeRef).filter(Boolean));
  const matchingProjects = [];

  if (normalizedExtracted.size > 0) {
    const projects = await Project.find({})
      .select('projectId name district status contractorName supportingDocuments')
      .lean();
    for (const p of projects) {
      for (const doc of p.supportingDocuments || []) {
        const docRefs = new Set([
          normalizeRef(doc.referenceNumber),
          ...extractReferencesFromText(`${doc.title} ${doc.notes} ${doc.fileName}`),
        ]);
        for (const ref of normalizedExtracted) {
          if (docRefs.has(ref)) {
            matchingProjects.push({
              projectId: p.projectId,
              projectName: p.name,
              district: p.district,
              status: p.status,
              contractorName: p.contractorName,
              matchedReference: ref,
              documentTitle: doc.title,
            });
          }
        }
      }
    }
  }

  return {
    ...extracted,
    crossProjectMatches: matchingProjects,
    duplicateFoundInRegistry: matchingProjects.length > 0,
  };
}
