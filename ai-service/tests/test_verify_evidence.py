import base64
import io
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import AI_SERVICE_API_KEY, app

client = TestClient(app)
HEADERS = {"X-AI-Service-Key": AI_SERVICE_API_KEY} if AI_SERVICE_API_KEY else {}


def _make_sample_image_b64(seed_offset: int = 0, blur: bool = False) -> str:
    img = Image.new("RGB", (320, 240), (220, 232, 224))
    draw = ImageDraw.Draw(img)
    if blur:
        arr = np.full((240, 320, 3), 128, dtype=np.uint8)
        img = Image.fromarray(arr)
    else:
        for i in range(0, 320, 24):
            draw.line([(i + seed_offset, 0), (i + 60, 240)], fill=(18, 92, 60), width=4)
        draw.rectangle([40 + seed_offset, 60, 260, 190], outline=(8, 45, 32), width=6)
        draw.ellipse([120, 90, 200, 160], fill=(34, 139, 94))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def test_verify_evidence_accepts_sharp_unique_image_and_detects_duplicates():
    img_b64 = _make_sample_image_b64(0)
    res1 = client.post(
        "/verify-evidence",
        headers=HEADERS,
        json={
            "image_base64": img_b64,
            "existing_hashes": [],
            "claimed_lat": 26.8321,
            "claimed_lng": 76.0482,
            "project_lat": 26.8321,
            "project_lng": 76.0482,
        },
    )
    assert res1.status_code == 200
    body1 = res1.json()
    assert body1["success"] is True
    assert body1["verdict"] == "Verified Match"
    assert body1["duplicateMatchFound"] is False
    assert body1["authenticityScore"] >= 70

    # Re-submit exact same image -> should trigger SHA-256 duplicate detection
    res2 = client.post(
        "/verify-evidence",
        headers=HEADERS,
        json={
            "image_base64": img_b64,
            "existing_hashes": [
                {
                    "recordId": "rec-1",
                    "projectId": "NGR-RJ-2026-0001",
                    "title": "Earlier road upload",
                    "sha256": body1["sha256"],
                    "phash": body1["perceptualHash"],
                }
            ],
        },
    )
    assert res2.status_code == 200
    body2 = res2.json()
    assert body2["verdict"] == "Duplicate Detected"
    assert body2["duplicateMatchFound"] is True
    assert body2["duplicateMatch"]["matchedProjectId"] == "NGR-RJ-2026-0001"
    assert body2["duplicateMatch"]["similarityPct"] == 100.0

    # Submit near-duplicate (pHash match without sha256 match) -> should trigger pHash duplicate detection
    res3 = client.post(
        "/verify-evidence",
        headers=HEADERS,
        json={
            "image_base64": _make_sample_image_b64(0),
            "existing_hashes": [
                {
                    "recordId": "rec-1",
                    "projectId": "NGR-RJ-2026-0002",
                    "title": "Drains inspection",
                    "sha256": "0" * 64,
                    "phash": body1["perceptualHash"],
                }
            ],
        },
    )
    assert res3.status_code == 200
    body3 = res3.json()
    assert body3["verdict"] == "Duplicate Detected"
    assert body3["duplicateMatchFound"] is True
    assert body3["duplicateMatch"]["matchType"] == "perceptual_phash"


def test_verify_evidence_flags_blurry_or_low_detail_images():
    flat_b64 = _make_sample_image_b64(0, blur=True)
    res = client.post("/verify-evidence", headers=HEADERS, json={"image_base64": flat_b64})
    assert res.status_code == 200
    body = res.json()
    assert body["verdict"] == "Blurry / Low Quality"
    assert body["authenticityScore"] < 55


def test_verify_evidence_compares_before_and_after_progress():
    before_b64 = _make_sample_image_b64(0)
    after_changed_b64 = _make_sample_image_b64(28)

    res_prog = client.post(
        "/verify-evidence",
        headers=HEADERS,
        json={
            "image_base64": after_changed_b64,
            "reference_image_base64": before_b64,
            "reported_progress": 90,
        },
    )
    assert res_prog.status_code == 200
    body_prog = res_prog.json()
    assert body_prog["beforeAfterComparison"]["baselineProvided"] is True
    assert body_prog["beforeAfterComparison"]["structuralChangePct"] >= 6.0

    # Identical image vs baseline when claiming 95% completion should flag minimal visual change
    res_no_change = client.post(
        "/verify-evidence",
        headers=HEADERS,
        json={
            "image_base64": before_b64,
            "reference_image_base64": before_b64,
            "reported_progress": 95,
        },
    )
    assert res_no_change.status_code == 200
    body_nc = res_no_change.json()
    assert body_nc["beforeAfterComparison"]["structuralChangePct"] < 6.0
    assert body_nc["verdict"] == "Progress Mismatch"
