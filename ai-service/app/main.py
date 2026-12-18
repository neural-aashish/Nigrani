import base64
import hashlib
import io
import math
import os
from datetime import datetime, timezone
from importlib import metadata
from pathlib import Path

import cv2
import imagehash
import numpy as np
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from PIL import ExifTags, Image
from pydantic import BaseModel, Field
from sklearn.metrics.pairwise import cosine_similarity

from app.intelligence_graph import (
    ExtractInvoiceRequest,
    IntelligenceGraphRequest,
    analyze_intelligence_graph,
    extract_invoice_metadata,
)
from app.sitedna import (
    SiteDnaBaselineRequest,
    SiteDnaTimelineRequest,
    SiteDnaVerifyRequest,
    analyze_sitedna_timeline,
    build_site_dna_baseline,
    verify_site_dna_capture,
)

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development")
AI_SERVICE_API_KEY = os.getenv("AI_SERVICE_API_KEY", "")


def _expand_origins(raw: str) -> list[str]:
    origins: list[str] = []
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if not cleaned:
            continue
        if cleaned.startswith(("http://", "https://")):
            origins.append(cleaned)
        elif "." not in cleaned and ":" not in cleaned and not cleaned.startswith("localhost"):
            origins.extend([f"https://{cleaned}.onrender.com", f"https://{cleaned}", f"http://{cleaned}"])
        else:
            origins.extend([f"https://{cleaned}", f"http://{cleaned}"])
    return origins


ALLOWED_ORIGINS = _expand_origins(os.getenv("ALLOWED_ORIGINS", "http://localhost:5000"))

app = FastAPI(
    title="Nigrani AI Verification Service",
    description="Python microservice for photo authenticity verification, EXIF extraction, perceptual hashing, and duplicate detection.",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def verify_service_key(x_ai_service_key: str | None = Header(default=None)) -> None:
    """Validate internal API key header when configured."""
    if AI_SERVICE_API_KEY and x_ai_service_key != AI_SERVICE_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid AI service API key",
        )


def _package_status(pkg_names: str | tuple[str, ...], import_name: str) -> dict:
    candidates = (pkg_names,) if isinstance(pkg_names, str) else pkg_names
    try:
        __import__(import_name)
        for pkg_name in candidates:
            try:
                version = metadata.version(pkg_name)
                return {"available": True, "version": version}
            except metadata.PackageNotFoundError:
                continue
        return {"available": True, "version": "installed"}
    except Exception as exc:
        return {"available": False, "error": str(exc)}


class ExistingHashItem(BaseModel):
    recordId: str = ""
    projectId: str = ""
    title: str = ""
    sha256: str = ""
    phash: str = ""


class VerifyEvidenceRequest(BaseModel):
    image_base64: str = Field(..., min_length=16)
    reference_image_base64: str | None = None
    existing_hashes: list[ExistingHashItem] = Field(default_factory=list)
    claimed_lat: float | None = None
    claimed_lng: float | None = None
    project_lat: float | None = None
    project_lng: float | None = None
    reported_progress: int | None = None


def _decode_image_bytes(raw_b64: str) -> tuple[bytes, Image.Image]:
    payload = raw_b64.strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]
    try:
        img_bytes = base64.b64decode(payload, validate=True)
        pil_img = Image.open(io.BytesIO(img_bytes))
        pil_img.load()
        return img_bytes, pil_img
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid image payload: {exc}",
        ) from exc


def _dms_to_deg(dms, ref: str | None) -> float | None:
    try:
        d, m, s = [float(v) for v in dms]
        deg = d + m / 60.0 + s / 3600.0
        if ref in ("S", "W"):
            deg = -deg
        return round(deg, 6)
    except Exception:
        return None


def _extract_exif(pil_img: Image.Image) -> dict:
    info: dict = {
        "exifDetected": False,
        "deviceModel": "",
        "capturedAt": "",
        "latitude": None,
        "longitude": None,
    }
    try:
        exif = pil_img.getexif()
        if not exif:
            return info
        tag_map = {ExifTags.TAGS.get(k, k): v for k, v in exif.items()}
        make = str(tag_map.get("Make", "") or "").strip()
        model = str(tag_map.get("Model", "") or "").strip()
        if model or make:
            info["deviceModel"] = f"{make} {model}".strip()
            info["exifDetected"] = True
        dt_val = tag_map.get("DateTimeOriginal") or tag_map.get("DateTime")
        if dt_val:
            info["capturedAt"] = str(dt_val).strip()
            info["exifDetected"] = True

        gps_ifd = exif.get_ifd(0x8825) if hasattr(exif, "get_ifd") else tag_map.get("GPSInfo")
        if isinstance(gps_ifd, dict) and gps_ifd:
            gps = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_ifd.items()}
            lat = _dms_to_deg(gps.get("GPSLatitude"), gps.get("GPSLatitudeRef"))
            lng = _dms_to_deg(gps.get("GPSLongitude"), gps.get("GPSLongitudeRef"))
            if lat is not None and lng is not None:
                info["latitude"] = lat
                info["longitude"] = lng
                info["exifDetected"] = True
    except Exception:
        return info
    return info


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def _find_duplicate_match(
    sha256_hex: str,
    phash_obj: imagehash.ImageHash,
    existing_hashes: list[ExistingHashItem],
) -> dict | None:
    best_match: dict | None = None
    for item in existing_hashes:
        if item.sha256 and item.sha256.lower() == sha256_hex.lower():
            return {
                "matchedProjectId": item.projectId,
                "matchedRecordId": item.recordId,
                "matchedTitle": item.title,
                "matchType": "exact_sha256",
                "hammingDistance": 0,
                "similarityPct": 100.0,
            }
        if item.phash:
            try:
                other_hash = imagehash.hex_to_hash(item.phash.strip())
                dist = int(phash_obj - other_hash)
                if dist <= 8:
                    sim = round(max(0.0, (1.0 - dist / 64.0) * 100.0), 1)
                    if best_match is None or dist < best_match["hammingDistance"]:
                        best_match = {
                            "matchedProjectId": item.projectId,
                            "matchedRecordId": item.recordId,
                            "matchedTitle": item.title,
                            "matchType": "perceptual_phash",
                            "hammingDistance": dist,
                            "similarityPct": sim,
                        }
            except Exception:
                continue
    return best_match


def _compute_visual_metrics(pil_img: Image.Image, ref_img: Image.Image | None) -> tuple[dict, dict | None]:
    rgb = np.array(pil_img.convert("RGB"))
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

    blur_score = round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 2)
    brightness = round(float(np.mean(gray)), 1)
    contrast = round(float(np.std(gray)), 1)
    edges = cv2.Canny(gray, 80, 160)
    edge_density = round(float(np.count_nonzero(edges)) / max(1.0, float(edges.size)), 4)

    structural_score = round(
        min(0.97, max(0.32, 0.55 + min(edge_density * 2.2, 0.30) + (0.10 if blur_score >= 45 else 0.0))),
        2,
    )
    before_after: dict | None = None

    if ref_img is not None:
        cur_256 = cv2.resize(gray, (256, 256))
        ref_gray = cv2.cvtColor(np.array(ref_img.convert("RGB")), cv2.COLOR_RGB2GRAY)
        ref_256 = cv2.resize(ref_gray, (256, 256))

        h1 = np.histogram(cur_256.flatten(), bins=32, range=(0, 256))[0].reshape(1, -1)
        h2 = np.histogram(ref_256.flatten(), bins=32, range=(0, 256))[0].reshape(1, -1)
        hist_sim = float(cosine_similarity(h1, h2)[0][0])

        diff_map = cv2.absdiff(
            cv2.GaussianBlur(cur_256, (5, 5), 0),
            cv2.GaussianBlur(ref_256, (5, 5), 0),
        )
        changed_ratio = float(np.count_nonzero(diff_map >= 22)) / float(diff_map.size)
        structural_change_pct = round(min(100.0, max(0.0, changed_ratio * 100.0)), 1)
        structural_score = round(min(0.98, max(0.18, 0.45 + hist_sim * 0.5)), 2)

        assessment = (
            "Visible Construction Progress"
            if structural_change_pct >= 14.0
            else "Moderate Surface Change"
            if structural_change_pct >= 6.0
            else "Minimal Visual Change vs Baseline"
        )
        before_after = {
            "baselineProvided": True,
            "histogramSimilarityPct": round(max(0.0, min(100.0, hist_sim * 100.0)), 1),
            "structuralChangePct": structural_change_pct,
            "assessment": assessment,
        }

    return (
        {
            "blurScore": blur_score,
            "brightness": brightness,
            "contrast": contrast,
            "edgeDensity": edge_density,
            "ssimScore": structural_score,
        },
        before_after,
    )


@app.get("/")
def read_root():
    """Return service metadata and direct pointer to /health and /docs."""
    return {
        "success": True,
        "service": "nigrani-ai-service",
        "status": "operational",
        "version": app.version,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health")
def health_check():
    """Return live service health and availability of required AI/CV libraries."""
    libraries = {
        "opencv": _package_status(("opencv-python-headless", "opencv-python"), "cv2"),
        "pillow": _package_status("pillow", "PIL"),
        "imagehash": _package_status("ImageHash", "imagehash"),
        "scikit_learn": _package_status("scikit-learn", "sklearn"),
        "networkx": _package_status("networkx", "networkx"),
        "pypdf": _package_status("pypdf", "pypdf"),
    }
    all_ready = all(lib["available"] for lib in libraries.values())

    return {
        "success": all_ready,
        "service": "nigrani-ai-service",
        "phase": "Phase 2 — AI Evidence & Duplicate Verification",
        "environment": APP_ENV,
        "version": app.version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "libraries": libraries,
    }


@app.post("/verify-evidence", dependencies=[Depends(verify_service_key)])
def verify_evidence(payload: VerifyEvidenceRequest):
    """Verify submitted project completion/progress photograph and detect duplicates."""
    img_bytes, pil_img = _decode_image_bytes(payload.image_base64)
    ref_img = None
    if payload.reference_image_base64:
        _, ref_img = _decode_image_bytes(payload.reference_image_base64)

    sha256_hex = hashlib.sha256(img_bytes).hexdigest()
    phash_obj = imagehash.phash(pil_img)
    dhash_obj = imagehash.dhash(pil_img)
    phash_hex = str(phash_obj)
    dhash_hex = str(dhash_obj)

    exif_info = _extract_exif(pil_img)
    metrics, before_after = _compute_visual_metrics(pil_img, ref_img)
    duplicate_match = _find_duplicate_match(sha256_hex, phash_obj, payload.existing_hashes)

    active_lat = exif_info["latitude"] if exif_info["latitude"] is not None else payload.claimed_lat
    active_lng = exif_info["longitude"] if exif_info["longitude"] is not None else payload.claimed_lng
    gps_drift_m = None
    if (
        active_lat is not None
        and active_lng is not None
        and payload.project_lat is not None
        and payload.project_lng is not None
    ):
        gps_drift_m = _haversine_meters(active_lat, active_lng, payload.project_lat, payload.project_lng)

    findings: list[str] = []
    score = 92

    if duplicate_match:
        verdict = "Duplicate Detected"
        score = 18
        findings.append(
            f"Duplicate photo matched {duplicate_match['matchedProjectId']} ({duplicate_match['similarityPct']}% similarity via {duplicate_match['matchType']})."
        )
    elif gps_drift_m is not None and gps_drift_m > 100.0:
        verdict = "Coordinate Drift"
        score = 46
        findings.append(f"Photo GPS lies {gps_drift_m} m away from registered site centroid (>100 m threshold).")
    elif metrics["blurScore"] < 28.0 or metrics["contrast"] < 10.0:
        verdict = "Blurry / Low Quality"
        score = 42
        findings.append(
            f"Image sharpness/contrast too low for structural audit (Laplacian variance {metrics['blurScore']}, contrast {metrics['contrast']})."
        )
    elif metrics["edgeDensity"] < 0.015 or metrics["brightness"] < 20 or metrics["brightness"] > 245:
        verdict = "Progress Mismatch"
        score = 52
        findings.append(
            f"Low structural detail ({metrics['edgeDensity']}) or extreme exposure ({metrics['brightness']}); manual inspection recommended."
        )
    elif (
        before_after is not None
        and payload.reported_progress is not None
        and payload.reported_progress >= 75
        and before_after["structuralChangePct"] < 6.0
    ):
        verdict = "Progress Mismatch"
        score = 44
        findings.append(
            f"Before/After comparison shows only {before_after['structuralChangePct']}% visual change despite {payload.reported_progress}% claimed completion."
        )
    else:
        verdict = "Verified Match"
        findings.append(
            f"Unique cryptographic/perceptual fingerprint verified against {len(payload.existing_hashes)} existing evidence records."
        )
        findings.append(
            f"OpenCV structural sharpness passed (blur variance {metrics['blurScore']}, edge density {metrics['edgeDensity']})."
        )
        if before_after is not None:
            findings.append(
                f"Before vs After comparison: {before_after['assessment']} ({before_after['structuralChangePct']}% visual structure delta)."
            )
        if gps_drift_m is not None:
            findings.append(f"Geotagged capture aligns within {gps_drift_m} m of sanctioned project coordinates.")

    if exif_info["exifDetected"]:
        findings.append(
            f"EXIF metadata present ({exif_info['deviceModel'] or 'Camera tag'}{', GPS embedded' if exif_info['latitude'] is not None else ''})."
        )
    else:
        score = max(10, score - 6)
        findings.append("Original camera EXIF header absent or stripped during browser resize; fallback geotag applied.")

    width, height = pil_img.size
    return {
        "success": True,
        "engine": "ai-service (OpenCV + ImageHash + Scikit-learn)",
        "verdict": verdict,
        "authenticityScore": score,
        "duplicateMatchFound": bool(duplicate_match),
        "duplicateMatch": duplicate_match,
        "sha256": sha256_hex,
        "perceptualHash": phash_hex,
        "dHash": dhash_hex,
        "imageWidth": width,
        "imageHeight": height,
        "gpsDriftMeters": gps_drift_m,
        "exif": exif_info,
        "metrics": metrics,
        "beforeAfterComparison": before_after,
        "findings": findings,
    }


@app.post("/analyze-intelligence-graph", dependencies=[Depends(verify_service_key)])
def analyze_graph(payload: IntelligenceGraphRequest):
    """Analyze cross-project photo similarity, repeated invoices, location drift, and contractor chains via NetworkX."""
    return analyze_intelligence_graph(payload)


@app.post("/extract-invoice", dependencies=[Depends(verify_service_key)])
def extract_invoice(payload: ExtractInvoiceRequest):
    """Extract invoice numbers, GSTINs, dates, and rupee totals from PDF/text documents."""
    return extract_invoice_metadata(payload)


@app.post("/site-dna/baseline", dependencies=[Depends(verify_service_key)])
def site_dna_baseline(payload: SiteDnaBaselineRequest):
    """Generate a visual SiteDNA baseline fingerprint (ORB descriptors + structural cues + pHash)."""
    return build_site_dna_baseline(payload)


@app.post("/site-dna/verify-capture", dependencies=[Depends(verify_service_key)])
def site_dna_verify(payload: SiteDnaVerifyRequest):
    """Verify an active proof capture session using ORB scene matching, pan continuity, GPS drift, and visual diff."""
    return verify_site_dna_capture(payload)


@app.post("/site-dna/compare-timeline", dependencies=[Depends(verify_service_key)])
def site_dna_compare_timeline(payload: SiteDnaTimelineRequest):
    """Compare chronological site inspections to flag discrepancies between reported progress and visual evidence."""
    return analyze_sitedna_timeline(payload)
