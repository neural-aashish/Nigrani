import base64
import io
import math
import re
from collections import defaultdict

import imagehash
import networkx as nx
from pydantic import BaseModel, Field
from pypdf import PdfReader


class GraphDocumentInput(BaseModel):
    documentId: str = ""
    title: str = ""
    documentType: str = ""
    referenceNumber: str = ""
    notes: str = ""
    fileName: str = ""
    uploadedAt: str = ""


class GraphProjectInput(BaseModel):
    projectId: str
    name: str
    category: str = ""
    district: str = ""
    village: str = ""
    gramPanchayat: str = ""
    status: str = ""
    contractorName: str = ""
    contractorReg: str = ""
    sanctionedBudget: float = 0.0
    fundsReleased: float = 0.0
    reportedExpenditure: float = 0.0
    physicalProgress: float = 0.0
    latitude: float | None = None
    longitude: float | None = None
    isDemoData: bool = False
    documents: list[GraphDocumentInput] = Field(default_factory=list)


class GraphEvidenceInput(BaseModel):
    recordId: str
    projectId: str
    title: str = ""
    stage: str = "During"
    imageUrl: str = ""
    sha256Checksum: str = ""
    perceptualHash: str = ""
    latitude: float | None = None
    longitude: float | None = None
    gpsDriftMeters: float | None = None
    capturedAt: str = ""
    verdict: str = ""
    supportingDocRef: str = ""
    supportingDocTitle: str = ""


class IntelligenceGraphRequest(BaseModel):
    projects: list[GraphProjectInput] = Field(default_factory=list)
    evidences: list[GraphEvidenceInput] = Field(default_factory=list)
    focusProjectId: str | None = None
    clusterId: str | None = None
    district: str | None = None
    signalType: str | None = "all"


class ExtractInvoiceRequest(BaseModel):
    file_name: str = ""
    mime_type: str = ""
    file_data_url: str = ""
    raw_text: str = ""


INVOICE_REF_REGEX = re.compile(
    r"\b(?:INV|BILL|VCH|TAX|MB|TR)-[A-Z0-9]{2,8}(?:-[A-Z0-9]{2,12})*\b",
    re.IGNORECASE,
)
LABELED_REF_REGEX = re.compile(
    r"(?:invoice|bill|voucher|measurement\s*book|ref(?:erence)?)\s*(?:no\.?|number|id|#|:)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{3,24})",
    re.IGNORECASE,
)
GSTIN_REGEX = re.compile(r"\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b")
AMOUNT_REGEX = re.compile(r"(?:₹|Rs\.?|INR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", re.IGNORECASE)
DATE_REGEX = re.compile(r"\b(?:\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})\b")


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def _normalize_ref(raw: str) -> str:
    cleaned = re.sub(r"\s+", "", (raw or "").strip().upper())
    cleaned = cleaned.strip(".,;:()[]{}")
    return cleaned if len(cleaned) >= 4 else ""


def _contractor_key(name: str, reg: str) -> str:
    if reg and reg.strip():
        return f"reg:{reg.strip().upper()}"
    return f"name:{re.sub(r'[^a-z0-9]+', '_', (name or 'unknown').lower()).strip('_')}"


def extract_invoice_metadata(payload: ExtractInvoiceRequest) -> dict:
    """Extract real invoice identifiers, GSTINs, dates, and monetary values from PDF/text documents."""
    text_chunks: list[str] = []
    extraction_mode = "text_metadata"
    ocr_note = ""

    if payload.raw_text.strip():
        text_chunks.append(payload.raw_text.strip())

    raw_b64 = (payload.file_data_url or "").strip()
    is_pdf = (
        "pdf" in (payload.mime_type or "").lower()
        or (payload.file_name or "").lower().endswith(".pdf")
        or raw_b64.lower().startswith("data:application/pdf")
    )
    is_image = (payload.mime_type or "").lower().startswith("image/") or raw_b64.lower().startswith(
        "data:image/"
    )

    if raw_b64:
        b64_part = raw_b64.split(",", 1)[1] if "," in raw_b64 and raw_b64.startswith("data:") else raw_b64
        try:
            raw_bytes = base64.b64decode(b64_part, validate=False)
            if is_pdf:
                reader = PdfReader(io.BytesIO(raw_bytes))
                pdf_text = "\n".join((page.extract_text() or "") for page in reader.pages).strip()
                if pdf_text:
                    text_chunks.append(pdf_text)
                    extraction_mode = "pypdf_text_layer"
                else:
                    extraction_mode = "pdf_without_text_layer"
                    ocr_note = (
                        "PDF contains scanned images without an embedded text layer; verify the invoice number manually."
                    )
            elif is_image:
                extraction_mode = "raster_image_no_text_layer"
                ocr_note = (
                    "Raster image OCR (Tesseract binary) is omitted on lightweight deployment nodes; "
                    "filename tokens are parsed and searchable PDFs extract full text."
                )
            else:
                decoded = raw_bytes.decode("utf-8", errors="ignore").strip()
                if decoded:
                    text_chunks.append(decoded)
                    extraction_mode = "plain_text_file"
        except Exception as exc:
            ocr_note = f"Document parsing fallback used ({exc})."

    if payload.file_name:
        text_chunks.append(payload.file_name)

    combined = "\n".join(text_chunks)
    refs: list[str] = []
    seen_refs: set[str] = set()
    for match in INVOICE_REF_REGEX.findall(combined):
        norm = _normalize_ref(match)
        if norm and norm not in seen_refs:
            seen_refs.add(norm)
            refs.append(norm)
    for match in LABELED_REF_REGEX.findall(combined):
        norm = _normalize_ref(match)
        if norm and any(ch.isdigit() for ch in norm) and norm not in seen_refs:
            seen_refs.add(norm)
            refs.append(norm)

    gstins = list(dict.fromkeys(GSTIN_REGEX.findall(combined.upper())))
    amounts = [m for m in AMOUNT_REGEX.findall(combined)]
    dates = list(dict.fromkeys(DATE_REGEX.findall(combined)))

    return {
        "success": True,
        "extractionMode": extraction_mode,
        "ocrNote": ocr_note,
        "extractedTextPreview": combined[:500].strip(),
        "invoiceNumbers": refs,
        "primaryInvoiceNumber": refs[0] if refs else "",
        "gstins": gstins,
        "amountsFound": amounts,
        "datesFound": dates,
    }


def _cluster_images(evidences: list[GraphEvidenceInput]) -> list[dict]:
    """Group evidence images by exact SHA-256 or ImageHash perceptual similarity (Hamming <= 8)."""
    parsed_hashes: list[tuple[int, object | None]] = []
    for idx, ev in enumerate(evidences):
        h_obj = None
        if ev.perceptualHash:
            try:
                h_obj = imagehash.hex_to_hash(ev.perceptualHash.strip())
            except Exception:
                h_obj = None
        parsed_hashes.append((idx, h_obj))

    n = len(evidences)
    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    pair_meta: dict[tuple[int, int], tuple[str, int, float]] = {}

    for i in range(n):
        for j in range(i + 1, n):
            ev_i, ev_j = evidences[i], evidences[j]
            if (
                ev_i.sha256Checksum
                and ev_j.sha256Checksum
                and ev_i.sha256Checksum.lower() == ev_j.sha256Checksum.lower()
            ):
                union(i, j)
                pair_meta[(i, j)] = ("exact_sha256", 0, 100.0)
                continue

            h_i = parsed_hashes[i][1]
            h_j = parsed_hashes[j][1]
            if h_i is not None and h_j is not None:
                dist = int(h_i - h_j)
                if dist <= 8:
                    sim = round(max(0.0, (1.0 - dist / 64.0) * 100.0), 1)
                    union(i, j)
                    pair_meta[(i, j)] = ("perceptual_phash", dist, sim)

    groups: dict[int, list[int]] = defaultdict(list)
    for idx in range(n):
        groups[find(idx)].append(idx)

    clusters: list[dict] = []
    for c_num, (_, member_indices) in enumerate(groups.items(), start=1):
        members = [evidences[idx] for idx in member_indices]
        distinct_projects = sorted({m.projectId for m in members})
        best_sim = 100.0
        best_dist = 0
        match_type = "unique"
        if len(member_indices) > 1:
            sims = []
            dists = []
            types = []
            for a_pos in range(len(member_indices)):
                for b_pos in range(a_pos + 1, len(member_indices)):
                    key = (
                        min(member_indices[a_pos], member_indices[b_pos]),
                        max(member_indices[a_pos], member_indices[b_pos]),
                    )
                    if key in pair_meta:
                        m_type, d, s = pair_meta[key]
                        types.append(m_type)
                        dists.append(d)
                        sims.append(s)
            if sims:
                best_sim = min(sims)
                best_dist = max(dists)
                match_type = "exact_sha256" if all(t == "exact_sha256" for t in types) else "perceptual_phash"

        primary = members[0]
        stable_slug = (primary.perceptualHash or primary.sha256Checksum[:12] or f"IMG{c_num:03d}").lower()
        clusters.append(
            {
                "clusterKey": f"IMG-{c_num:03d}",
                "nodeId": f"img:{stable_slug}",
                "sha256": primary.sha256Checksum,
                "perceptualHash": primary.perceptualHash,
                "thumbnailUrl": primary.imageUrl,
                "matchType": match_type,
                "similarityPct": best_sim,
                "hammingDistance": best_dist,
                "distinctProjects": distinct_projects,
                "isCrossProjectReuse": len(distinct_projects) >= 2,
                "submissions": [
                    {
                        "recordId": m.recordId,
                        "projectId": m.projectId,
                        "title": m.title,
                        "stage": m.stage,
                        "imageUrl": m.imageUrl,
                        "capturedAt": m.capturedAt,
                        "sha256Checksum": m.sha256Checksum,
                        "perceptualHash": m.perceptualHash,
                        "gpsDriftMeters": m.gpsDriftMeters,
                    }
                    for m in members
                ],
            }
        )

    return clusters


def analyze_intelligence_graph(payload: IntelligenceGraphRequest) -> dict:
    """Build heterogeneous evidence graph and run NetworkX cluster discovery & centrality."""
    projects = payload.projects
    if payload.district:
        target_d = payload.district.strip().lower()
        projects = [p for p in projects if p.district.strip().lower() == target_d]

    project_map: dict[str, GraphProjectInput] = {p.projectId: p for p in projects}
    evidences = [ev for ev in payload.evidences if ev.projectId in project_map]

    g_hetero = nx.MultiGraph()
    suspicion_proj = nx.Graph()
    for p in projects:
        suspicion_proj.add_node(p.projectId)

    node_records: dict[str, dict] = {}
    edge_records: list[dict] = []
    project_signals: dict[str, dict[str, list[dict]]] = {
        p.projectId: {
            "image": [],
            "invoice": [],
            "location": [],
            "financial": [],
            "contractor": [],
        }
        for p in projects
    }

    def add_node(node_id: str, node_type: str, label: str, risk_level: str, details: dict) -> None:
        if node_id not in node_records:
            node_records[node_id] = {
                "id": node_id,
                "nodeType": node_type,
                "label": label,
                "riskLevel": risk_level,
                "details": details,
            }
            g_hetero.add_node(node_id, nodeType=node_type, label=label)

    def add_edge(
        edge_id: str,
        source: str,
        target: str,
        edge_type: str,
        signal_type: str,
        suspicious: bool,
        severity: str,
        label: str,
        why_created: str,
        supporting_evidence: dict,
    ) -> None:
        g_hetero.add_edge(source, target, key=edge_id, edgeType=edge_type, suspicious=suspicious)
        edge_records.append(
            {
                "id": edge_id,
                "source": source,
                "target": target,
                "edgeType": edge_type,
                "signalType": signal_type,
                "suspicious": suspicious,
                "severity": severity,
                "label": label,
                "whyCreated": why_created,
                "supportingEvidence": supporting_evidence,
            }
        )

    # 1. Project & Contractor Nodes
    contractor_projects: dict[str, list[GraphProjectInput]] = defaultdict(list)
    for p in projects:
        proj_node_id = f"proj:{p.projectId}"
        add_node(
            proj_node_id,
            "project",
            p.projectId,
            "High" if p.status == "Flagged for Review" else "Low",
            {
                "projectId": p.projectId,
                "name": p.name,
                "category": p.category,
                "district": p.district,
                "gramPanchayat": p.gramPanchayat,
                "village": p.village,
                "status": p.status,
                "contractorName": p.contractorName,
                "contractorReg": p.contractorReg,
                "sanctionedBudget": p.sanctionedBudget,
                "fundsReleased": p.fundsReleased,
                "reportedExpenditure": p.reportedExpenditure,
                "physicalProgress": p.physicalProgress,
                "latitude": p.latitude,
                "longitude": p.longitude,
                "isDemoData": p.isDemoData,
            },
        )

        if p.contractorName:
            ckey = _contractor_key(p.contractorName, p.contractorReg)
            contractor_projects[ckey].append(p)

    for ckey, c_projects in contractor_projects.items():
        first_p = c_projects[0]
        ctr_node_id = f"ctr:{ckey}"
        add_node(
            ctr_node_id,
            "contractor",
            first_p.contractorName,
            "Contextual",
            {
                "contractorKey": ckey,
                "name": first_p.contractorName,
                "registrationNumber": first_p.contractorReg,
                "projectCount": len(c_projects),
                "projectIds": [cp.projectId for cp in c_projects],
                "note": "Shared contractor relationship is organizational context and not proof of irregularity on its own.",
            },
        )
        for cp in c_projects:
            reason = (
                f"{first_p.contractorName} ({first_p.contractorReg or 'Reg pending'}) is assigned contractor for "
                f"{cp.projectId} ({cp.village}, {cp.district})."
            )
            add_edge(
                f"edge:ctr:{ckey}->{cp.projectId}",
                ctr_node_id,
                f"proj:{cp.projectId}",
                "WORKED_ON",
                "contractor",
                False,
                "neutral",
                "WORKED_ON",
                reason,
                {"contractorReg": first_p.contractorReg, "totalContractorProjects": len(c_projects)},
            )
            if len(c_projects) >= 2:
                peer_ids = [x.projectId for x in c_projects if x.projectId != cp.projectId]
                project_signals[cp.projectId]["contractor"].append(
                    {
                        "contractorName": first_p.contractorName,
                        "registrationNumber": first_p.contractorReg,
                        "peerProjects": peer_ids,
                        "note": "Shared contractor context — review alongside independent evidence/invoice indicators.",
                    }
                )

    # 2. Cross-Project Image Intelligence (SHA-256 + ImageHash pHash)
    image_clusters = _cluster_images(evidences)
    for img_c in image_clusters:
        # Include cross-project reused images OR suspicious photos; single clean photos still available per project
        include_node = img_c["isCrossProjectReuse"] or (
            payload.focusProjectId and payload.focusProjectId in img_c["distinctProjects"]
        )
        if not include_node:
            continue

        node_id = img_c["nodeId"]
        is_reuse = img_c["isCrossProjectReuse"]
        add_node(
            node_id,
            "image",
            f"Photo {img_c['clusterKey']}" if not is_reuse else f"Reused Photo ({img_c['similarityPct']}%)",
            "Critical" if is_reuse else "Low",
            img_c,
        )

        # Track per-project submissions inside this cluster
        seen_proj_edges: set[str] = set()
        for sub in img_c["submissions"]:
            pid = sub["projectId"]
            if pid in seen_proj_edges:
                continue
            seen_proj_edges.add(pid)
            other_projects = [x for x in img_c["distinctProjects"] if x != pid]
            if is_reuse:
                why = (
                    f"Image match ({img_c['similarityPct']}% via {img_c['matchType']}, Hamming distance "
                    f"{img_c['hammingDistance']}) connects {pid} with {', '.join(other_projects)}."
                )
                edge_type = "REUSED_ACROSS"
                edge_label = f"REUSED_PHOTO · {img_c['similarityPct']}%"
                add_edge(
                    f"edge:{node_id}->{pid}",
                    node_id,
                    f"proj:{pid}",
                    edge_type,
                    "image",
                    True,
                    "Critical",
                    edge_label,
                    why,
                    img_c,
                )
                project_signals[pid]["image"].append(
                    {
                        "clusterKey": img_c["clusterKey"],
                        "matchType": img_c["matchType"],
                        "similarityPct": img_c["similarityPct"],
                        "hammingDistance": img_c["hammingDistance"],
                        "matchedProjects": other_projects,
                        "submissions": img_c["submissions"],
                        "whyCreated": why,
                    }
                )
            else:
                why = f"Evidence capture {sub['recordId']} ({sub['stage']}) submitted for {pid}."
                add_edge(
                    f"edge:{node_id}->{pid}",
                    node_id,
                    f"proj:{pid}",
                    "SUBMITTED_FOR",
                    "image",
                    False,
                    "neutral",
                    "SUBMITTED_FOR",
                    why,
                    sub,
                )

        if is_reuse:
            d_list = img_c["distinctProjects"]
            for i in range(len(d_list)):
                for j in range(i + 1, len(d_list)):
                    suspicion_proj.add_edge(d_list[i], d_list[j], reason="reused_image")

    # 3. Contractor & Invoice Relationship Analysis
    invoice_occurrences: dict[str, list[dict]] = defaultdict(list)
    for p in projects:
        for doc in p.documents:
            extracted_refs: list[str] = []
            if doc.referenceNumber:
                norm = _normalize_ref(doc.referenceNumber)
                if norm:
                    extracted_refs.append(norm)
            for found in INVOICE_REF_REGEX.findall(f"{doc.title} {doc.notes} {doc.fileName}"):
                norm = _normalize_ref(found)
                if norm and norm not in extracted_refs:
                    extracted_refs.append(norm)

            for ref in extracted_refs:
                invoice_occurrences[ref].append(
                    {
                        "projectId": p.projectId,
                        "projectName": p.name,
                        "contractorName": p.contractorName,
                        "contractorReg": p.contractorReg,
                        "documentId": doc.documentId,
                        "title": doc.title,
                        "documentType": doc.documentType,
                        "referenceNumber": ref,
                        "notes": doc.notes,
                        "uploadedAt": doc.uploadedAt,
                    }
                )

    for ev in evidences:
        if ev.supportingDocRef:
            norm = _normalize_ref(ev.supportingDocRef)
            if norm and not any(
                x["projectId"] == ev.projectId and x["referenceNumber"] == norm
                for x in invoice_occurrences[norm]
            ):
                p = project_map[ev.projectId]
                invoice_occurrences[norm].append(
                    {
                        "projectId": ev.projectId,
                        "projectName": p.name,
                        "contractorName": p.contractorName,
                        "contractorReg": p.contractorReg,
                        "documentId": ev.recordId,
                        "title": ev.supportingDocTitle or ev.title,
                        "documentType": "Evidence Supporting Bill",
                        "referenceNumber": norm,
                        "notes": "",
                        "uploadedAt": ev.capturedAt,
                    }
                )

    for inv_ref, occs in invoice_occurrences.items():
        distinct_pids = sorted({o["projectId"] for o in occs})
        is_duplicate_inv = len(distinct_pids) >= 2
        include_inv = is_duplicate_inv or (payload.focusProjectId and payload.focusProjectId in distinct_pids)
        if not include_inv:
            continue

        inv_node_id = f"inv:{inv_ref}"
        add_node(
            inv_node_id,
            "invoice",
            inv_ref,
            "High" if is_duplicate_inv else "Low",
            {
                "referenceNumber": inv_ref,
                "isRepeatedAcrossProjects": is_duplicate_inv,
                "projectCount": len(distinct_pids),
                "projects": distinct_pids,
                "occurrences": occs,
            },
        )

        linked_contractors: set[str] = set()
        for pid in distinct_pids:
            p = project_map[pid]
            peer_pids = [x for x in distinct_pids if x != pid]
            proj_docs = [o for o in occs if o["projectId"] == pid]
            if is_duplicate_inv:
                why = (
                    f"Invoice/reference identifier {inv_ref} appears across multiple projects: "
                    f"{pid} and {', '.join(peer_pids)}."
                )
                add_edge(
                    f"edge:{inv_node_id}->{pid}",
                    inv_node_id,
                    f"proj:{pid}",
                    "REPEATED_INVOICE",
                    "invoice",
                    True,
                    "High",
                    f"MATCHING_INVOICE · {inv_ref}",
                    why,
                    {"referenceNumber": inv_ref, "matchedProjects": peer_pids, "documents": proj_docs},
                )
                project_signals[pid]["invoice"].append(
                    {
                        "referenceNumber": inv_ref,
                        "isRepeated": True,
                        "matchedProjects": peer_pids,
                        "documents": occs,
                        "whyCreated": why,
                    }
                )
            else:
                why = f"Supporting document reference {inv_ref} recorded on {pid}."
                add_edge(
                    f"edge:{inv_node_id}->{pid}",
                    inv_node_id,
                    f"proj:{pid}",
                    "BILLED_TO",
                    "invoice",
                    False,
                    "neutral",
                    f"DOC · {inv_ref}",
                    why,
                    {"referenceNumber": inv_ref, "documents": proj_docs},
                )

            if p.contractorName:
                ckey = _contractor_key(p.contractorName, p.contractorReg)
                if ckey not in linked_contractors:
                    linked_contractors.add(ckey)
                    add_edge(
                        f"edge:{inv_node_id}->ctr:{ckey}",
                        inv_node_id,
                        f"ctr:{ckey}",
                        "LINKED_TO_CONTRACTOR",
                        "invoice",
                        False,
                        "neutral",
                        "ISSUED_UNDER",
                        f"Document {inv_ref} filed under project executed by {p.contractorName}.",
                        {"contractorName": p.contractorName, "referenceNumber": inv_ref},
                    )

        if is_duplicate_inv:
            for i in range(len(distinct_pids)):
                for j in range(i + 1, len(distinct_pids)):
                    suspicion_proj.add_edge(distinct_pids[i], distinct_pids[j], reason="repeated_invoice")

    # 4. Location Intelligence (Geofence drift >100m & cross-project coordinate overlap)
    for ev in evidences:
        p = project_map[ev.projectId]
        drift = ev.gpsDriftMeters
        if (
            drift is None
            and ev.latitude is not None
            and ev.longitude is not None
            and p.latitude is not None
            and p.longitude is not None
        ):
            drift = _haversine_meters(p.latitude, p.longitude, ev.latitude, ev.longitude)

        if drift is not None and drift > 100.0:
            loc_node_id = f"loc:{ev.recordId}"
            add_node(
                loc_node_id,
                "location",
                f"GPS Drift +{round(drift)}m",
                "High",
                {
                    "recordId": ev.recordId,
                    "projectId": ev.projectId,
                    "gpsDriftMeters": drift,
                    "photoLat": ev.latitude,
                    "photoLng": ev.longitude,
                    "projectLat": p.latitude,
                    "projectLng": p.longitude,
                    "village": p.village,
                    "district": p.district,
                },
            )
            why = (
                f"Evidence {ev.recordId} submitted for {ev.projectId} ({p.village}) was captured "
                f"{drift} m from registered project coordinates (>100 m threshold)."
            )
            add_edge(
                f"edge:{loc_node_id}->{ev.projectId}",
                loc_node_id,
                f"proj:{ev.projectId}",
                "GEOFENCE_MISMATCH",
                "location",
                True,
                "High",
                f"DRIFT +{round(drift)}m",
                why,
                {"gpsDriftMeters": drift, "recordId": ev.recordId},
            )
            project_signals[ev.projectId]["location"].append(
                {
                    "type": "geofence_mismatch",
                    "recordId": ev.recordId,
                    "gpsDriftMeters": drift,
                    "photoLat": ev.latitude,
                    "photoLng": ev.longitude,
                    "whyCreated": why,
                }
            )

    # Cross-project GPS overlap check (different distant projects receiving photos from <=150m spot)
    geo_evidences = [e for e in evidences if e.latitude is not None and e.longitude is not None]
    overlap_idx = 0
    seen_overlap_pairs: set[tuple[str, str]] = set()
    for i in range(len(geo_evidences)):
        for j in range(i + 1, len(geo_evidences)):
            ei, ej = geo_evidences[i], geo_evidences[j]
            if ei.projectId == ej.projectId:
                continue
            pair_key = (min(ei.projectId, ej.projectId), max(ei.projectId, ej.projectId))
            if pair_key in seen_overlap_pairs:
                continue
            pi, pj = project_map[ei.projectId], project_map[ej.projectId]
            if None in (pi.latitude, pi.longitude, pj.latitude, pj.longitude):
                continue
            site_dist = _haversine_meters(pi.latitude, pi.longitude, pj.latitude, pj.longitude)
            photo_dist = _haversine_meters(ei.latitude, ei.longitude, ej.latitude, ej.longitude)
            if site_dist > 1000.0 and photo_dist <= 150.0:
                seen_overlap_pairs.add(pair_key)
                overlap_idx += 1
                loc_id = f"loc:OVERLAP-{overlap_idx:02d}"
                add_node(
                    loc_id,
                    "location",
                    f"Shared GPS Spot ({round(photo_dist)}m)",
                    "Critical",
                    {
                        "photoDistanceMeters": photo_dist,
                        "projectCentroidDistanceMeters": site_dist,
                        "projects": list(pair_key),
                        "records": [ei.recordId, ej.recordId],
                    },
                )
                for pid_target, rec in ((ei.projectId, ei), (ej.projectId, ej)):
                    why = (
                        f"Photo {rec.recordId} on {pid_target} shares capture coordinates within {photo_dist} m "
                        f"of another project whose sanctioned site is {round(site_dist / 1000, 1)} km away."
                    )
                    add_edge(
                        f"edge:{loc_id}->{pid_target}",
                        loc_id,
                        f"proj:{pid_target}",
                        "COORDINATE_OVERLAP",
                        "location",
                        True,
                        "Critical",
                        f"GPS_OVERLAP ({round(photo_dist)}m)",
                        why,
                        {"photoDistanceMeters": photo_dist, "siteDistanceMeters": site_dist},
                    )
                    project_signals[pid_target]["location"].append(
                        {
                            "type": "coordinate_overlap",
                            "matchedProject": pair_key[1] if pair_key[0] == pid_target else pair_key[0],
                            "photoDistanceMeters": photo_dist,
                            "whyCreated": why,
                        }
                    )
                suspicion_proj.add_edge(pair_key[0], pair_key[1], reason="coordinate_overlap")

    # 5. Expenditure & Spend-vs-Progress Intelligence
    for p in projects:
        util_pct = (
            round((p.reportedExpenditure / p.sanctionedBudget) * 100, 1) if p.sanctionedBudget > 0 else 0.0
        )
        gap_pct = round(util_pct - (p.physicalProgress or 0.0), 1)
        overrun = p.sanctionedBudget > 0 and p.reportedExpenditure > p.sanctionedBudget
        release_overrun = p.fundsReleased > 0 and p.reportedExpenditure > p.fundsReleased

        if overrun or release_overrun or gap_pct >= 25.0:
            exp_id = f"exp:{p.projectId}"
            exp_label = (
                f"Spend {util_pct}% vs {p.physicalProgress:.0f}% Work"
                if gap_pct >= 25.0
                else "Budget Overrun"
            )
            add_node(
                exp_id,
                "expenditure",
                exp_label,
                "High" if gap_pct < 40 and not overrun else "Critical",
                {
                    "projectId": p.projectId,
                    "sanctionedBudget": p.sanctionedBudget,
                    "fundsReleased": p.fundsReleased,
                    "reportedExpenditure": p.reportedExpenditure,
                    "utilizationPct": util_pct,
                    "physicalProgress": p.physicalProgress,
                    "gapPct": gap_pct,
                },
            )
            why = (
                f"{p.projectId} reports {util_pct}% budget utilization (₹{round(p.reportedExpenditure):,}) "
                f"against {p.physicalProgress:.0f}% physical progress (+{gap_pct} pt variance)."
            )
            add_edge(
                f"edge:{exp_id}->{p.projectId}",
                exp_id,
                f"proj:{p.projectId}",
                "SPEND_VARIANCE",
                "financial",
                True,
                "High",
                f"VARIANCE +{gap_pct} pts",
                why,
                {"utilizationPct": util_pct, "physicalProgress": p.physicalProgress, "gapPct": gap_pct},
            )
            project_signals[p.projectId]["financial"].append(
                {
                    "utilizationPct": util_pct,
                    "physicalProgress": p.physicalProgress,
                    "gapPct": gap_pct,
                    "whyCreated": why,
                }
            )

    # Link contractor chains in suspicion_proj ONLY when at least one project under that contractor has anomalies
    def _has_anomaly(pid: str) -> bool:
        sigs = project_signals[pid]
        return bool(sigs["image"] or sigs["invoice"] or sigs["location"] or sigs["financial"])

    benign_shared_contractors: list[dict] = []
    for ckey, c_projects in contractor_projects.items():
        if len(c_projects) < 2:
            continue
        anomalous_members = [cp for cp in c_projects if _has_anomaly(cp.projectId)]
        if anomalous_members:
            for i in range(len(c_projects)):
                for j in range(i + 1, len(c_projects)):
                    if _has_anomaly(c_projects[i].projectId) or _has_anomaly(c_projects[j].projectId):
                        suspicion_proj.add_edge(
                            c_projects[i].projectId, c_projects[j].projectId, reason="contractor_with_anomaly"
                        )
        else:
            benign_shared_contractors.append(
                {
                    "contractorName": c_projects[0].contractorName,
                    "registrationNumber": c_projects[0].contractorReg,
                    "projectIds": [cp.projectId for cp in c_projects],
                    "note": "Multiple works assigned without duplicate images, repeated invoices, GPS drift, or spend variance.",
                }
            )

    # 6. NetworkX Connected Components -> Cross-Project Suspicion Cluster Discovery
    clusters: list[dict] = []
    cluster_counter = 0
    for comp in nx.connected_components(suspicion_proj):
        comp_pids = sorted(comp)
        if len(comp_pids) < 2:
            continue
        if not any(_has_anomaly(pid) for pid in comp_pids):
            continue

        cluster_counter += 1
        cid = f"CLU-{cluster_counter:02d}"

        has_img = any(project_signals[pid]["image"] for pid in comp_pids)
        has_inv = any(project_signals[pid]["invoice"] for pid in comp_pids)
        has_loc = any(project_signals[pid]["location"] for pid in comp_pids)
        has_fin = any(project_signals[pid]["financial"] for pid in comp_pids)
        has_ctr = any(project_signals[pid]["contractor"] for pid in comp_pids)

        score = 0
        indicators: list[str] = []
        if has_img:
            score += 32
            indicators.append("Cross-Project Photo Reuse")
        if has_inv:
            score += 28
            indicators.append("Repeated Invoice Identifier")
        if has_loc:
            score += 18
            indicators.append("Geofence / Location Anomaly")
        if has_fin:
            score += 14
            indicators.append("Expenditure-Progress Variance")
        if has_ctr:
            score += 8
            indicators.append("Shared Contractor Chain")

        score = min(100, score)
        level = "Critical" if score >= 75 else "High" if score >= 50 else "Moderate"
        districts = sorted({project_map[pid].district for pid in comp_pids if project_map[pid].district})
        total_sanctioned = sum(project_map[pid].sanctionedBudget for pid in comp_pids)
        total_expenditure = sum(project_map[pid].reportedExpenditure for pid in comp_pids)

        why_flagged: list[str] = []
        for pid in comp_pids:
            for item in project_signals[pid]["image"]:
                why_flagged.append(item["whyCreated"])
            for item in project_signals[pid]["invoice"]:
                why_flagged.append(item["whyCreated"])
            for item in project_signals[pid]["location"]:
                why_flagged.append(item["whyCreated"])
            for item in project_signals[pid]["financial"]:
                why_flagged.append(item["whyCreated"])
        # Deduplicate preserving order
        why_flagged = list(dict.fromkeys(why_flagged))

        clusters.append(
            {
                "clusterId": cid,
                "title": f"{'–'.join(districts) or 'Cross-District'} Evidence & Contractor Network ({len(comp_pids)} projects)",
                "projectIds": comp_pids,
                "districts": districts,
                "suspicionScore": score,
                "riskLevel": level,
                "signalFlags": {
                    "imageReuse": has_img,
                    "repeatedInvoice": has_inv,
                    "locationAnomaly": has_loc,
                    "financialVariance": has_fin,
                    "sharedContractor": has_ctr,
                },
                "indicators": indicators,
                "totalSanctionedBudget": total_sanctioned,
                "totalReportedExpenditure": total_expenditure,
                "whyFlagged": why_flagged[:10],
                "recommendedAction": (
                    "Order joint audit inspection across linked projects: cross-verify site photographs, "
                    "original GST invoices, and GPS boundaries before releasing pending tranches."
                ),
            }
        )

    clusters.sort(key=lambda c: (-c["suspicionScore"], -len(c["projectIds"]), c["clusterId"]))
    # Re-number after sorting descending so top cluster is always CLU-01
    for idx, clu in enumerate(clusters, start=1):
        clu["clusterId"] = f"CLU-{idx:02d}"

    # Centrality on undirected projection of heterogeneous graph
    g_simple = nx.Graph(g_hetero)
    deg_centrality = nx.degree_centrality(g_simple) if len(g_simple) > 0 else {}
    bet_centrality = nx.betweenness_centrality(g_simple) if len(g_simple) > 2 else {}
    bridge_entities = []
    for nid, score in sorted(bet_centrality.items(), key=lambda x: -x[1])[:8]:
        rec = node_records.get(nid)
        if not rec or score <= 0:
            continue
        bridge_entities.append(
            {
                "nodeId": nid,
                "nodeType": rec["nodeType"],
                "label": rec["label"],
                "betweennessCentrality": round(score, 3),
                "degreeCentrality": round(deg_centrality.get(nid, 0.0), 3),
            }
        )

    # 7. Determine active subgraph filter (focusProjectId, clusterId, or signalType)
    selected_cluster = None
    if payload.clusterId:
        selected_cluster = next((c for c in clusters if c["clusterId"] == payload.clusterId), None)

    allowed_node_ids: set[str] | None = None
    if payload.focusProjectId and f"proj:{payload.focusProjectId}" in g_simple:
        focus_nid = f"proj:{payload.focusProjectId}"
        ego_nodes = set(nx.ego_graph(g_simple, focus_nid, radius=2).nodes())
        allowed_node_ids = ego_nodes
    elif selected_cluster:
        cluster_nodes: set[str] = set()
        for pid in selected_cluster["projectIds"]:
            pnid = f"proj:{pid}"
            if pnid in g_simple:
                cluster_nodes.add(pnid)
                cluster_nodes.update(g_simple.neighbors(pnid))
        allowed_node_ids = cluster_nodes
    elif clusters:
        # Default centerpiece view highlights all suspicious clusters + their connected evidence/entities
        cluster_nodes = set()
        for clu in clusters:
            for pid in clu["projectIds"]:
                pnid = f"proj:{pid}"
                if pnid in g_simple:
                    cluster_nodes.add(pnid)
                    cluster_nodes.update(g_simple.neighbors(pnid))
        allowed_node_ids = cluster_nodes

    filtered_edges = edge_records
    if allowed_node_ids is not None:
        filtered_edges = [
            e for e in edge_records if e["source"] in allowed_node_ids and e["target"] in allowed_node_ids
        ]

    if payload.signalType and payload.signalType != "all":
        sig = payload.signalType.strip().lower()
        filtered_edges = [e for e in filtered_edges if e["signalType"] == sig]

    connected_nids: set[str] = set()
    for e in filtered_edges:
        connected_nids.add(e["source"])
        connected_nids.add(e["target"])
    if payload.focusProjectId and f"proj:{payload.focusProjectId}" in node_records:
        connected_nids.add(f"proj:{payload.focusProjectId}")

    filtered_nodes = [
        node_records[nid] for nid in node_records if nid in connected_nids
    ]

    # Compute deterministic layered positions by nodeType so React Flow renders cleanly without overlap
    tier_order = ["contractor", "project", "image", "invoice", "location", "expenditure"]
    grouped_by_tier: dict[str, list[dict]] = defaultdict(list)
    for nd in filtered_nodes:
        grouped_by_tier[nd["nodeType"]].append(nd)

    col_x = {
        "contractor": 40,
        "project": 360,
        "image": 720,
        "invoice": 1020,
        "location": 720,
        "expenditure": 1020,
    }
    row_offsets = {
        "location": 280,
        "expenditure": 280,
    }

    positioned_nodes: list[dict] = []
    # Separate vertical stacks per column cleanly
    col_y_tracker: dict[int, int] = defaultdict(lambda: 40)
    for t_name in tier_order:
        items = sorted(grouped_by_tier.get(t_name, []), key=lambda d: d["label"])
        x = col_x[t_name]
        if t_name in row_offsets and col_y_tracker[x] < row_offsets[t_name]:
            col_y_tracker[x] = row_offsets[t_name]
        for item in items:
            y = col_y_tracker[x]
            col_y_tracker[x] += 132
            positioned_nodes.append(
                {
                    **item,
                    "position": {"x": x, "y": y},
                }
            )

    # Focused project detective dossier (Section 5 MVP panel)
    selected_project_dossier = None
    focus_pid = payload.focusProjectId or (clusters[0]["projectIds"][0] if clusters else None)
    if focus_pid and focus_pid in project_map:
        fp = project_map[focus_pid]
        peer_connections: list[dict] = []
        seen_peers: set[str] = set()
        for clu in clusters:
            if focus_pid in clu["projectIds"]:
                for peer_id in clu["projectIds"]:
                    if peer_id != focus_pid and peer_id not in seen_peers:
                        seen_peers.add(peer_id)
                        peer_p = project_map[peer_id]
                        peer_connections.append(
                            {
                                "projectId": peer_id,
                                "name": peer_p.name,
                                "district": peer_p.district,
                                "status": peer_p.status,
                                "sanctionedBudget": peer_p.sanctionedBudget,
                                "clusterId": clu["clusterId"],
                            }
                        )
        selected_project_dossier = {
            "projectId": fp.projectId,
            "name": fp.name,
            "district": fp.district,
            "village": fp.village,
            "status": fp.status,
            "contractorName": fp.contractorName,
            "contractorReg": fp.contractorReg,
            "sanctionedBudget": fp.sanctionedBudget,
            "fundsReleased": fp.fundsReleased,
            "reportedExpenditure": fp.reportedExpenditure,
            "physicalProgress": fp.physicalProgress,
            "connectedProjects": peer_connections,
            "signals": project_signals[focus_pid],
        }

    return {
        "success": True,
        "engine": "ai-service (Python + NetworkX + ImageHash)",
        "summary": {
            "totalProjectsAnalyzed": len(projects),
            "totalEvidenceAnalyzed": len(evidences),
            "suspiciousClustersCount": len(clusters),
            "crossProjectReusedImageGroups": sum(1 for c in image_clusters if c["isCrossProjectReuse"]),
            "repeatedInvoiceRefs": sum(
                1 for occs in invoice_occurrences.values() if len({o["projectId"] for o in occs}) >= 2
            ),
            "geofenceMismatchCount": sum(len(project_signals[pid]["location"]) for pid in project_signals),
            "benignSharedContractorsCount": len(benign_shared_contractors),
            "graphNodesCount": len(positioned_nodes),
            "graphEdgesCount": len(filtered_edges),
        },
        "clusters": clusters,
        "benignSharedContractors": benign_shared_contractors,
        "bridgeEntities": bridge_entities,
        "selectedFocus": selected_project_dossier,
        "nodes": positioned_nodes,
        "edges": filtered_edges,
        "note": (
            "Graph indicators connect related evidence, invoices, locations, and contractors for auditor review; "
            "a shared contractor or visual match alone does not establish corruption."
        ),
    }
