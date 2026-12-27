"""Tests for GET /health, CORS, local access token, and rate limiting."""

from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.conftest import make_image_bytes


def test_health_mock_mode_reports_null_model(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data == {
        "status": "ok",
        "service": "drishti-saathi-backend",
        "ai_mode": "mock",
        "model": None,
        "version": "1.0.0",
    }


def test_health_antigravity_cli_degraded_when_missing() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AGY_CLI_PATH="nonexistent_agy_bin")
    app = create_app(settings=settings)
    with patch("shutil.which", return_value=None), TestClient(app) as tc:
        resp = tc.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["ai_mode"] == "antigravity_cli"
    assert data["model"] == "gemini-4-hydrogen"
    assert data["status"] == "degraded"


def test_health_antigravity_cli_ok_when_cli_and_ocr_present() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli")
    app = create_app(settings=settings)
    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch("pytesseract.get_languages", return_value=["eng", "hin"]),
        TestClient(app) as tc,
    ):
        resp = tc.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["ai_mode"] == "antigravity_cli"
    assert data["model"] == "gemini-4-hydrogen"


def test_cors_allows_configured_origin_and_blocks_unknown(client: TestClient) -> None:
    allowed = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert allowed.headers.get("access-control-allow-credentials") is None

    disallowed = client.options(
        "/health",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in disallowed.headers


def test_local_app_token_enforced_when_configured() -> None:
    settings = Settings(AI_PROVIDER="mock", LOCAL_APP_TOKEN="secret-local-token")
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        unauth = tc.post(
            "/ask",
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert unauth.status_code == 401
        assert unauth.json()["success"] is False

        auth = tc.post(
            "/ask",
            headers={"X-App-Token": "secret-local-token"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert auth.status_code == 200


def test_rate_limit_enforced() -> None:
    settings = Settings(AI_PROVIDER="mock", RATE_LIMIT_PER_MINUTE=2)
    app = create_app(settings=settings)
    img = make_image_bytes("PNG")
    with TestClient(app) as tc:
        for _ in range(2):
            r = tc.post("/analyze", files={"image": ("t.png", img, "image/png")}, data={"language": "en"})
            assert r.status_code == 200
        blocked = tc.post("/analyze", files={"image": ("t.png", img, "image/png")}, data={"language": "en"})
        assert blocked.status_code == 429
        assert blocked.json()["success"] is False
