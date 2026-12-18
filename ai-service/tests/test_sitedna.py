import base64
import io

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import AI_SERVICE_API_KEY, app

client = TestClient(app)
HEADERS = {"X-AI-Service-Key": AI_SERVICE_API_KEY} if AI_SERVICE_API_KEY else {}


def _encode_site_scene(variant: str = "jan", shift_x: int = 0) -> str:
    img = Image.new("RGB", (320, 240), (226, 232, 224))
    draw = ImageDraw.Draw(img)
    # Fixed background landmarks (trees/buildings/horizon)
    draw.rectangle([10 + shift_x, 30, 75 + shift_x, 120], fill=(95, 118, 102), outline=(35, 55, 42))
    draw.polygon([(220 + shift_x, 110), (260 + shift_x, 45), (300 + shift_x, 110)], fill=(54, 92, 68))
    draw.line([(0, 120), (320, 120)], fill=(60, 72, 66), width=2)
    # Road / civil foundation corridor
    draw.rectangle([30 + shift_x, 150, 290 + shift_x, 220], fill=(175, 178, 170), outline=(90, 95, 88))
    if variant in ("feb", "mar"):
        # Major concrete structure / tank piers added in February
        for px in (60, 110, 160, 210):
            draw.rectangle([px + shift_x, 65, px + 24 + shift_x, 185], fill=(22, 95, 62), outline=(10, 40, 25))
            draw.line([(px + shift_x, 80), (px + 24 + shift_x, 170)], fill=(210, 235, 220), width=2)
        draw.rectangle([50 + shift_x, 50, 245 + shift_x, 76], fill=(16, 78, 50), outline=(8, 42, 26))
    if variant == "mar":
        # Nearly identical to Feb except tiny painted marker, modeling minimal visual delta despite +30 pp claim
        draw.rectangle([240 + shift_x, 188, 252 + shift_x, 196], fill=(20, 110, 75))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def test_sitedna_baseline_and_active_proof_pan_verification():
    jan_b64 = _encode_site_scene("jan", shift_x=0)
    base_res = client.post(
        "/site-dna/baseline",
        headers=HEADERS,
        json={
            "projectId": "NGR-RJ-2026-0003",
            "imagesBase64": [jan_b64],
            "latitude": 27.2564,
            "longitude": 75.1795,
            "landmarksHint": ["Existing Panchayat hall east wall", "Graded soil corridor"],
        },
    )
    assert base_res.status_code == 200
    base = base_res.json()
    assert base["siteDnaId"] == "SDNA-NGR-RJ-2026-0003"
    assert base["orbKeypointsCount"] > 10
    assert len(base["orbDescriptorsBase64"]) > 16

    # Live pan burst across same site (shift_x=0 -> 8 -> 16)
    pan_frames = [
        _encode_site_scene("feb", shift_x=0),
        _encode_site_scene("feb", shift_x=8),
        _encode_site_scene("feb", shift_x=16),
    ]
    verify_ok = client.post(
        "/site-dna/verify-capture",
        headers=HEADERS,
        json={
            "projectId": "NGR-RJ-2026-0003",
            "challengeId": "CHL-101",
            "framesBase64": pan_frames,
            "baselineDescriptorsBase64": base["orbDescriptorsBase64"],
            "baselinePhash": base["perceptualHash"],
            "previousInspectionImageBase64": jan_b64,
            "previousReportedProgress": 20,
            "currentReportedProgress": 60,
            "claimedLat": 27.25645,
            "claimedLng": 75.17955,
            "projectLat": 27.2564,
            "projectLng": 75.1795,
        },
    )
    assert verify_ok.status_code == 200
    ok_body = verify_ok.json()
    assert ok_body["locationConsistent"] is True
    assert ok_body["panDetected"] is True
    assert ok_body["staticFramesSuspected"] is False
    assert ok_body["visualChangeVsPrevPct"] >= 10.0

    # Static identical frames spoof test
    same_frame = _encode_site_scene("feb", shift_x=0)
    verify_static = client.post(
        "/site-dna/verify-capture",
        headers=HEADERS,
        json={
            "projectId": "NGR-RJ-2026-0003",
            "framesBase64": [same_frame, same_frame, same_frame],
            "baselineDescriptorsBase64": base["orbDescriptorsBase64"],
            "claimedLat": 27.2564,
            "claimedLng": 75.1795,
            "projectLat": 27.2564,
            "projectLng": 75.1795,
        },
    )
    assert verify_static.status_code == 200
    static_body = verify_static.json()
    assert static_body["staticFramesSuspected"] is True
    assert static_body["evidenceReliability"] == "Needs Review"


def test_sitedna_construction_change_intelligence_flags_feb_to_mar_discrepancy():
    jan = _encode_site_scene("jan")
    feb = _encode_site_scene("feb")
    mar = _encode_site_scene("mar")

    res = client.post(
        "/site-dna/compare-timeline",
        headers=HEADERS,
        json={
            "projectId": "NGR-RJ-2026-0003",
            "inspections": [
                {"inspectionId": "INSP-JAN", "label": "January (20%)", "reportedProgress": 20, "imageBase64": jan},
                {"inspectionId": "INSP-FEB", "label": "February (60%)", "reportedProgress": 60, "imageBase64": feb},
                {"inspectionId": "INSP-MAR", "label": "March (90%)", "reportedProgress": 90, "imageBase64": mar},
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["totalInspectionsCompared"] == 3
    assert data["discrepancyCount"] >= 1
    assert data["overallReliability"] == "Discrepancy Flagged"
    jan_feb, feb_mar = data["comparisons"]
    assert jan_feb["discrepancyFlagged"] is False
    assert jan_feb["visualChangePct"] > 10.0
    assert feb_mar["reportedDeltaPct"] == 30
    assert feb_mar["visualChangePct"] < 5.0
    assert feb_mar["discrepancyFlagged"] is True
    assert feb_mar["diffOverlayDataUrl"].startswith("data:image/png;base64,")
