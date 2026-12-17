import os
from datetime import datetime, timezone
from importlib import metadata
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development")
AI_SERVICE_API_KEY = os.getenv("AI_SERVICE_API_KEY", "")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5000").split(",")
    if origin.strip()
]

app = FastAPI(
    title="Nigrani AI Verification Service",
    description="Python microservice foundation for image verification, EXIF extraction, and anomaly scoring.",
    version="0.1.0",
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


def _package_status(pkg_name: str, import_name: str) -> dict:
    try:
        __import__(import_name)
        version = metadata.version(pkg_name)
        return {"available": True, "version": version}
    except Exception as exc:
        return {"available": False, "error": str(exc)}


@app.get("/health")
def health_check():
    """Return live service health and availability of required AI/CV libraries."""
    libraries = {
        "opencv": _package_status("opencv-python", "cv2"),
        "pillow": _package_status("pillow", "PIL"),
        "imagehash": _package_status("ImageHash", "imagehash"),
        "scikit_learn": _package_status("scikit-learn", "sklearn"),
    }
    all_ready = all(lib["available"] for lib in libraries.values())

    return {
        "success": all_ready,
        "service": "nigrani-ai-service",
        "phase": "Phase 1 — Foundation",
        "environment": APP_ENV,
        "version": app.version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "libraries": libraries,
    }
