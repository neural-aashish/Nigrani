from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_root_endpoint_reports_service_links():
    response = client.get("/")
    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["service"] == "nigrani-ai-service"
    assert payload["health"] == "/health"


def test_health_endpoint_reports_cv_and_ml_libraries():
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["service"] == "nigrani-ai-service"
    for lib in ("opencv", "pillow", "imagehash", "scikit_learn"):
        assert payload["libraries"][lib]["available"] is True
        assert payload["libraries"][lib]["version"]
    