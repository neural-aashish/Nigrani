import base64
import hashlib
import io
import math
import os
import tempfile
from datetime import datetime, timezone

import cv2
import imagehash
import numpy as np
from fastapi import HTTPException, status
from PIL import Image
from pydantic import BaseModel, Field
from sklearn.metrics.pairwise import cosine_similarity


class SiteDnaBaselineRequest(BaseModel):
    projectId: str = Field(..., min_length=2, max_length=80)
    imagesBase64: list[str] = Field(..., min_length=1, max_length=4)
    latitude: float | None = None
    longitude: float | None = None
    landmarksHint: list[str] = Field(default_factory=list)


class SiteDnaDeviceSensors(BaseModel):
    userAgent: str = ""
    hasOrientationSensor: bool = False
    panBetaDeltaDeg: float | None = None
    captureMode: str = "live_camera"


class SiteDnaVerifyRequest(BaseModel):
    projectId: str = Field(..., min_length=2, max_length=80)
    challengeId: str = ""
    panDirection: str = "left_to_right"
    framesBase64: list[str] = Field(default_factory=list, max_length=10)
    videoBase64: str | None = None
    baselineDescriptorsBase64: str = ""
    baselineImageBase64: str | None = None
    baselinePhash: str = ""
    previousInspectionImageBase64: str | None = None
    previousReportedProgress: int | None = None
    currentReportedProgress: int | None = None
    claimedLat: float | None = None
    claimedLng: float | None = None
    projectLat: float | None = None
    projectLng: float | None = None
    durationSec: float = 5.0
    deviceSensors: SiteDnaDeviceSensors = Field(default_factory=SiteDnaDeviceSensors)


class TimelineInspectionItem(BaseModel):
    inspectionId: str = ""
    label: str = ""
    capturedAt: str = ""
    reportedProgress: int = 0
    imageBase64: str = ""
    sceneMatchScore: float | None = None


class SiteDnaTimelineRequest(BaseModel):
    projectId: str = Field(..., min_length=2, max_length=80)
    inspections: list[TimelineInspectionItem] = Field(..., min_length=1, max_length=12)


def _decode_b64_image(raw: str) -> tuple[bytes, Image.Image, np.ndarray]:
    payload = (raw or "").strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]
    if not payload:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty image payload")
    try:
        raw_bytes = base64.b64decode(payload, validate=True)
        pil_img = Image.open(io.BytesIO(raw_bytes))
        pil_img.load()
        rgb = np.array(pil_img.convert("RGB"))
        return raw_bytes, pil_img, rgb
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid SiteDNA image payload: {exc}",
        ) from exc


def _extract_frames_from_video_b64(video_b64: str, max_frames: int = 6) -> list[str]:
    payload = (video_b64 or "").strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]
    if not payload:
        return []
    raw_bytes = base64.b64decode(payload)
    tmp_path = ""
    frames_out: list[str] = []
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=".webm")
        os.close(fd)
        with open(tmp_path, "wb") as f:
            f.write(raw_bytes)
        cap = cv2.VideoCapture(tmp_path)
        if not cap.isOpened():
            return []
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        if total_frames > 0:
            indices = sorted(
                set(
                    int(round(i * max(0, total_frames - 1) / max(1, min(max_frames, total_frames) - 1)))
                    for i in range(min(max_frames, total_frames))
                )
            )
            for idx in indices:
                cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                ok, frame_bgr = cap.read()
                if ok and frame_bgr is not None:
                    ok_enc, buf = cv2.imencode(".jpg", frame_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
                    if ok_enc:
                        frames_out.append("data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii"))
        else:
            step = 0
            while len(frames_out) < max_frames:
                ok, frame_bgr = cap.read()
                if not ok or frame_bgr is None:
                    break
                if step % 10 == 0:
                    ok_enc, buf = cv2.imencode(".jpg", frame_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
                    if ok_enc:
                        frames_out.append("data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii"))
                step += 1
        cap.release()
    except Exception:
        return []
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
    return frames_out


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def _compute_orb(gray: np.ndarray, n_features: int = 240) -> tuple[int, np.ndarray | None]:
    resized = cv2.resize(gray, (512, 384))
    orb = cv2.ORB_create(nfeatures=n_features)
    keypoints, descriptors = orb.detectAndCompute(resized, None)
    if descriptors is None or len(descriptors) == 0:
        return 0, None
    return len(keypoints), descriptors


def _encode_descriptors(descriptors: np.ndarray | None, max_rows: int = 120) -> str:
    if descriptors is None or len(descriptors) == 0:
        return ""
    clipped = descriptors[:max_rows].astype(np.uint8)
    raw = clipped.tobytes()
    return base64.b64encode(raw).decode("ascii")


def _decode_descriptors(b64_str: str) -> np.ndarray | None:
    if not b64_str:
        return None
    try:
        raw = base64.b64decode(b64_str.strip())
        if not raw or len(raw) % 32 != 0:
            return None
        rows = len(raw) // 32
        return np.frombuffer(raw, dtype=np.uint8).reshape((rows, 32))
    except Exception:
        return None


def _match_orb_descriptors(desc_a: np.ndarray | None, desc_b: np.ndarray | None) -> tuple[int, float]:
    if desc_a is None or desc_b is None or len(desc_a) < 4 or len(desc_b) < 4:
        return 0, 0.0
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    matches = bf.match(desc_a, desc_b)
    if not matches:
        return 0, 0.0
    good = [m for m in matches if m.distance <= 58]
    denom = max(12.0, min(float(len(desc_a)), float(len(desc_b))) * 0.42)
    score = round(min(100.0, max(0.0, (len(good) / denom) * 100.0)), 1)
    return len(good), score


def _compare_pair_metrics(rgb_prev: np.ndarray, rgb_curr: np.ndarray, make_overlay: bool = True) -> dict:
    g1 = cv2.cvtColor(cv2.resize(rgb_prev, (320, 240)), cv2.COLOR_RGB2GRAY)
    g2 = cv2.cvtColor(cv2.resize(rgb_curr, (320, 240)), cv2.COLOR_RGB2GRAY)

    blur1 = cv2.GaussianBlur(g1, (5, 5), 0)
    blur2 = cv2.GaussianBlur(g2, (5, 5), 0)

    # Normalize illumination slightly to soften shadow/exposure false positives while tracking structural deltas
    eq1 = cv2.equalizeHist(blur1)
    eq2 = cv2.equalizeHist(blur2)

    raw_diff = cv2.absdiff(blur1, blur2)
    norm_diff = cv2.absdiff(eq1, eq2)

    changed_ratio = float(np.count_nonzero(norm_diff >= 32)) / float(norm_diff.size)
    visual_change_pct = round(min(100.0, max(0.0, changed_ratio * 100.0)), 1)

    edges1 = cv2.Canny(blur1, 70, 150)
    edges2 = cv2.Canny(blur2, 70, 150)
    ed1 = float(np.count_nonzero(edges1)) / max(1.0, float(edges1.size))
    ed2 = float(np.count_nonzero(edges2)) / max(1.0, float(edges2.size))
    edge_delta_pct = round((ed2 - ed1) * 100.0, 2)

    brightness_delta = round(abs(float(np.mean(g2)) - float(np.mean(g1))), 1)

    h1 = np.histogram(g1.flatten(), bins=32, range=(0, 256))[0].reshape(1, -1)
    h2 = np.histogram(g2.flatten(), bins=32, range=(0, 256))[0].reshape(1, -1)
    hist_sim = float(cosine_similarity(h1, h2)[0][0])
    ssim_score = round(min(0.99, max(0.12, hist_sim * (1.0 - min(0.5, changed_ratio * 0.7)))), 2)

    overlay_b64 = ""
    if make_overlay:
        base_bgr = cv2.cvtColor(cv2.resize(rgb_curr, (320, 240)), cv2.COLOR_RGB2BGR)
        heat_mask = norm_diff >= 32
        overlay = base_bgr.copy()
        # Highlight changed zones in luminous emerald-cyan tint for clear visual inspection
        overlay[heat_mask] = (80, 210, 45)
        blended = cv2.addWeighted(base_bgr, 0.58, overlay, 0.42, 0)
        ok_enc, buf = cv2.imencode(".png", blended)
        if ok_enc:
            overlay_b64 = "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode("ascii")

    return {
        "visualChangePct": visual_change_pct,
        "edgeDeltaPct": edge_delta_pct,
        "brightnessDelta": brightness_delta,
        "ssimScore": ssim_score,
        "rawPixelMeanDelta": round(float(np.mean(raw_diff)), 1),
        "diffOverlayDataUrl": overlay_b64,
    }


def _describe_structural_features(gray: np.ndarray, landmarks_hint: list[str]) -> dict:
    edges = cv2.Canny(gray, 75, 165)
    edge_density = round(float(np.count_nonzero(edges)) / max(1.0, float(edges.size)), 4)
    lap_var = round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 1)
    brightness = round(float(np.mean(gray)), 1)
    contrast = round(float(np.std(gray)), 1)

    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=55, minLineLength=35, maxLineGap=12)
    linear_count = int(len(lines)) if lines is not None else 0

    structural_cues = list(dict.fromkeys([s.strip() for s in landmarks_hint if str(s).strip()]))
    if not structural_cues:
        if linear_count >= 18:
            structural_cues.append("Strong linear geometry (walls, road corridor, or formwork edges)")
        else:
            structural_cues.append("Natural terrain & perimeter horizon contour")
        if edge_density >= 0.06:
            structural_cues.append("High-detail masonry / surface texture pattern")
        else:
            structural_cues.append("Open site surface / low vertical structure profile")

    return {
        "blurScore": lap_var,
        "brightness": brightness,
        "contrast": contrast,
        "edgeDensity": edge_density,
        "linearGeometryCount": linear_count,
        "structuralCues": structural_cues,
    }


def build_site_dna_baseline(payload: SiteDnaBaselineRequest) -> dict:
    decoded_frames = [_decode_b64_image(raw) for raw in payload.imagesBase64]
    primary_bytes, primary_pil, primary_rgb = decoded_frames[0]
    primary_gray = cv2.cvtColor(primary_rgb, cv2.COLOR_RGB2GRAY)

    orb_count, orb_desc = _compute_orb(primary_gray, n_features=240)
    desc_b64 = _encode_descriptors(orb_desc, max_rows=120)
    sha256_hex = hashlib.sha256(primary_bytes).hexdigest()
    phash_hex = str(imagehash.phash(primary_pil))
    features = _describe_structural_features(primary_gray, payload.landmarksHint)

    fingerprint_seed = f"{payload.projectId.upper()}|{sha256_hex}|{phash_hex}|{desc_b64[:64]}"
    fingerprint_hash = hashlib.sha256(fingerprint_seed.encode("utf-8")).hexdigest()

    return {
        "success": True,
        "engine": "ai-service (OpenCV ORB + ImageHash SiteDNA v1)",
        "projectId": payload.projectId.upper(),
        "siteDnaId": f"SDNA-{payload.projectId.upper()}",
        "fingerprintHash": fingerprint_hash,
        "orbKeypointsCount": orb_count,
        "orbDescriptorsBase64": desc_b64,
        "sha256": sha256_hex,
        "perceptualHash": phash_hex,
        "imageWidth": primary_pil.size[0],
        "imageHeight": primary_pil.size[1],
        "visualFeatures": features,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
    }


def verify_site_dna_capture(payload: SiteDnaVerifyRequest) -> dict:
    frames_raw = list(payload.framesBase64)
    if not frames_raw and payload.videoBase64:
        frames_raw = _extract_frames_from_video_b64(payload.videoBase64, max_frames=6)
    if not frames_raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide live 5-second capture frames or a site video clip for SiteDNA verification.",
        )

    decoded = [_decode_b64_image(raw) for raw in frames_raw]
    mid_idx = len(decoded) // 2
    primary_bytes, primary_pil, primary_rgb = decoded[mid_idx]
    primary_gray = cv2.cvtColor(primary_rgb, cv2.COLOR_RGB2GRAY)

    sha256_hex = hashlib.sha256(primary_bytes).hexdigest()
    phash_obj = imagehash.phash(primary_pil)
    phash_hex = str(phash_obj)
    sharpness = round(float(cv2.Laplacian(primary_gray, cv2.CV_64F).var()), 1)
    brightness = round(float(np.mean(primary_gray)), 1)

    # 1. ORB Scene Matching against SiteDNA Baseline
    cap_orb_count, cap_desc = _compute_orb(primary_gray, n_features=240)
    base_desc = _decode_descriptors(payload.baselineDescriptorsBase64)
    base_rgb = None
    if payload.baselineImageBase64:
        _, _, base_rgb = _decode_b64_image(payload.baselineImageBase64)
        if base_desc is None:
            _, base_desc = _compute_orb(cv2.cvtColor(base_rgb, cv2.COLOR_RGB2GRAY), n_features=240)

    good_matches, scene_match_score = _match_orb_descriptors(base_desc, cap_desc)
    phash_sim = None
    if payload.baselinePhash:
        try:
            dist = int(phash_obj - imagehash.hex_to_hash(payload.baselinePhash.strip()))
            phash_sim = round(max(0.0, (1.0 - dist / 64.0) * 100.0), 1)
            # Blend ORB with conservative perceptual context only if baseline descriptors exist
            if base_desc is not None and good_matches == 0 and phash_sim >= 65.0:
                scene_match_score = max(scene_match_score, round(phash_sim * 0.45, 1))
        except Exception:
            phash_sim = None

    has_baseline = base_desc is not None
    scene_consistent = (good_matches >= 6 or scene_match_score >= 28.0) if has_baseline else True

    # 2. Live Pan Capture Continuity across sequential frames
    inter_frame_deltas: list[float] = []
    if len(decoded) >= 2:
        for idx in range(1, len(decoded)):
            g_a = cv2.cvtColor(cv2.resize(decoded[idx - 1][2], (160, 120)), cv2.COLOR_RGB2GRAY)
            g_b = cv2.cvtColor(cv2.resize(decoded[idx][2], (160, 120)), cv2.COLOR_RGB2GRAY)
            mean_diff = float(np.mean(cv2.absdiff(g_a, g_b)))
            inter_frame_deltas.append(round(mean_diff, 2))

    avg_pan_delta = round(sum(inter_frame_deltas) / max(1, len(inter_frame_deltas)), 2) if inter_frame_deltas else 0.0
    static_frames_suspected = len(decoded) >= 2 and avg_pan_delta < 1.2
    pan_detected = len(decoded) >= 2 and 1.2 <= avg_pan_delta <= 75.0
    live_motion_score = (
        0.0
        if len(decoded) < 2
        else 18.0
        if static_frames_suspected
        else min(98.0, round(42.0 + avg_pan_delta * 1.4, 1))
    )

    # 3. GPS Consistency
    gps_drift_m = None
    if (
        payload.claimedLat is not None
        and payload.claimedLng is not None
        and payload.projectLat is not None
        and payload.projectLng is not None
    ):
        gps_drift_m = _haversine_meters(payload.claimedLat, payload.claimedLng, payload.projectLat, payload.projectLng)
    location_consistent = gps_drift_m is None or gps_drift_m <= 100.0

    # 4. Change detection vs previous inspection & baseline
    prev_change_metrics = None
    if payload.previousInspectionImageBase64:
        _, _, prev_rgb = _decode_b64_image(payload.previousInspectionImageBase64)
        prev_change_metrics = _compare_pair_metrics(prev_rgb, primary_rgb, make_overlay=True)
    elif base_rgb is not None:
        prev_change_metrics = _compare_pair_metrics(base_rgb, primary_rgb, make_overlay=True)

    visual_change_pct = prev_change_metrics["visualChangePct"] if prev_change_metrics else 0.0
    ssim_score = prev_change_metrics["ssimScore"] if prev_change_metrics else 0.85
    diff_overlay = prev_change_metrics["diffOverlayDataUrl"] if prev_change_metrics else ""

    # 5. Reliability & Findings (Conservative CI logic)
    findings: list[str] = []
    reliability = "High"

    if not location_consistent:
        reliability = "Needs Review"
        findings.append(
            f"Captured GPS lies {gps_drift_m} m from project site centroid (exceeds 100 m threshold)."
        )
    if has_baseline and not scene_consistent:
        reliability = "Needs Review"
        findings.append(
            f"ORB scene matching found only {good_matches} landmark keypoint matches ({scene_match_score}%) vs SiteDNA baseline."
        )
    elif has_baseline:
        findings.append(
            f"Scene matches project SiteDNA baseline ({good_matches} ORB landmark matches, {scene_match_score}% confidence)."
        )

    if len(decoded) >= 2:
        if static_frames_suspected:
            reliability = "Needs Review"
            findings.append(
                f"Submitted frames show near-zero motion across the capture sequence (mean delta {avg_pan_delta}); static reuse suspected."
            )
        elif pan_detected:
            findings.append(
                f"Multi-frame pan motion verified across {len(decoded)} sampled frames (mean structural flow {avg_pan_delta})."
            )
    else:
        if reliability == "High":
            reliability = "Moderate"
        findings.append("Single-frame inspection uploaded; live 5-second video pan signals unavailable.")

    if (
        payload.previousReportedProgress is not None
        and payload.currentReportedProgress is not None
        and prev_change_metrics is not None
    ):
        rep_delta = payload.currentReportedProgress - payload.previousReportedProgress
        if rep_delta >= 20 and visual_change_pct < 7.0:
            reliability = "Needs Review"
            findings.append(
                f"Progress discrepancy: reported progress rose by +{rep_delta} percentage points while visual change measured {visual_change_pct}%."
            )
        elif prev_change_metrics["brightnessDelta"] > 65.0:
            if reliability == "High":
                reliability = "Uncertain"
            findings.append(
                f"Large illumination shift ({prev_change_metrics['brightnessDelta']} brightness delta) limits certainty of CV progress delta."
            )

    if sharpness < 25.0:
        if reliability == "High":
            reliability = "Uncertain"
        findings.append(f"Low frame sharpness (Laplacian variance {sharpness}); re-capture recommended in daylight.")

    return {
        "success": True,
        "engine": "ai-service (OpenCV ORB + Multi-Frame Diff SiteDNA v1)",
        "projectId": payload.projectId.upper(),
        "orbKeypointsCount": cap_orb_count,
        "orbGoodMatches": good_matches,
        "sceneMatchScore": scene_match_score,
        "sceneConsistent": scene_consistent,
        "liveMotionScore": live_motion_score,
        "panDetected": pan_detected,
        "staticFramesSuspected": static_frames_suspected,
        "keyframeCount": len(decoded),
        "interFrameDeltas": inter_frame_deltas,
        "gpsDriftMeters": gps_drift_m,
        "locationConsistent": location_consistent,
        "visualChangeVsPrevPct": visual_change_pct,
        "ssimScore": ssim_score,
        "blurScore": sharpness,
        "brightness": brightness,
        "sha256": sha256_hex,
        "perceptualHash": phash_hex,
        "diffOverlayDataUrl": diff_overlay,
        "evidenceReliability": reliability,
        "findings": findings,
        "caveatNote": "Computer vision estimates visual change only; lighting, weather, camera angles, or internal work may affect change scores.",
    }


def analyze_sitedna_timeline(payload: SiteDnaTimelineRequest) -> dict:
    inspections = [item for item in payload.inspections if item.imageBase64]
    comparisons: list[dict] = []

    if len(inspections) >= 2:
        decoded_list = []
        for item in inspections:
            _, _, rgb = _decode_b64_image(item.imageBase64)
            decoded_list.append((item, rgb))

        for i in range(1, len(decoded_list)):
            prev_item, prev_rgb = decoded_list[i - 1]
            curr_item, curr_rgb = decoded_list[i]
            pair_metrics = _compare_pair_metrics(prev_rgb, curr_rgb, make_overlay=True)
            rep_delta = int(curr_item.reportedProgress) - int(prev_item.reportedProgress)
            vis_pct = pair_metrics["visualChangePct"]

            discrepancy = False
            status_label = "Aligned"
            if rep_delta >= 20 and vis_pct < 7.0:
                discrepancy = True
                status_label = "Discrepancy Flagged"
                finding = (
                    f"Reported progress increased by {rep_delta} percentage points, but visual evidence shows minimal structural change ({vis_pct}%). Flagged for auditor inspection."
                )
            elif pair_metrics["brightnessDelta"] > 70.0 and vis_pct >= 8.0:
                status_label = "Uncertain"
                finding = (
                    f"Visual diff measured {vis_pct}%, but strong lighting variance ({pair_metrics['brightnessDelta']} brightness delta) makes automated estimate uncertain."
                )
            elif vis_pct >= 10.0:
                status_label = "Visible Change"
                finding = (
                    f"Visible structural/surface changes ({vis_pct}% visual change) accompany a +{max(0, rep_delta)} percentage point progress update."
                )
            else:
                status_label = "Low Visual Change"
                finding = (
                    f"Conservative change delta ({vis_pct}%) measured against reported +{max(0, rep_delta)} percentage point change."
                )

            comparisons.append(
                {
                    "comparisonLabel": f"{prev_item.label or prev_item.inspectionId} vs {curr_item.label or curr_item.inspectionId}",
                    "fromInspectionId": prev_item.inspectionId,
                    "toInspectionId": curr_item.inspectionId,
                    "fromProgress": int(prev_item.reportedProgress),
                    "toProgress": int(curr_item.reportedProgress),
                    "reportedDeltaPct": rep_delta,
                    "visualChangePct": vis_pct,
                    "edgeDeltaPct": pair_metrics["edgeDeltaPct"],
                    "ssimScore": pair_metrics["ssimScore"],
                    "brightnessDelta": pair_metrics["brightnessDelta"],
                    "statusLabel": status_label,
                    "discrepancyFlagged": discrepancy,
                    "finding": finding,
                    "diffOverlayDataUrl": pair_metrics["diffOverlayDataUrl"],
                }
            )

    discrepancy_count = sum(1 for c in comparisons if c["discrepancyFlagged"])
    overall_reliability = (
        "Discrepancy Flagged"
        if discrepancy_count > 0
        else "Insufficient Inspections"
        if len(inspections) < 2
        else "Verified Longitudinal Progression"
    )

    return {
        "success": True,
        "engine": "ai-service (OpenCV Longitudinal Change Intelligence)",
        "projectId": payload.projectId.upper(),
        "totalInspectionsCompared": len(inspections),
        "discrepancyCount": discrepancy_count,
        "overallReliability": overall_reliability,
        "comparisons": comparisons,
        "limitationNote": "Visual changes do not automatically equal construction completion percentages. Lighting, weather, angles, and unseen interior/underground work can affect computer vision.",
    }
