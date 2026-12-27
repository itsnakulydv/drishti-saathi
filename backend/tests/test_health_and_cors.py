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


def test_cors_expo_web_headers_and_error_responses() -> None:
    settings = Settings(AI_PROVIDER="mock", LOCAL_APP_TOKEN="secret-local-token")
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        # GET /health with allowed Expo Web origin
        health_resp = tc.get("/health", headers={"Origin": "http://localhost:8081"})
        assert health_resp.status_code == 200
        assert health_resp.headers.get("access-control-allow-origin") == "http://localhost:8081"

        # Preflight OPTIONS allows X-App-Token and Content-Type
        preflight = tc.options(
            "/analyze",
            headers={
                "Origin": "http://localhost:19006",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type, X-App-Token",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "http://localhost:19006"
        allowed_headers = {
            h.strip().lower()
            for h in preflight.headers.get("access-control-allow-headers", "").split(",")
            if h.strip()
        }
        assert {"content-type", "x-app-token"}.issubset(allowed_headers)

        # 401 from RequestBoundaryMiddleware still includes CORS headers
        r401 = tc.post(
            "/ask",
            headers={"Origin": "http://localhost:8081"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r401.status_code == 401
        assert r401.headers.get("access-control-allow-origin") == "http://localhost:8081"

        # 413 from RequestBoundaryMiddleware still includes CORS headers
        r413 = tc.post(
            "/ask",
            headers={
                "Origin": "http://localhost:8081",
                "X-App-Token": "secret-local-token",
                "Content-Length": "70000",
            },
            content=b"{}",
        )
        assert r413.status_code == 413
        assert r413.headers.get("access-control-allow-origin") == "http://localhost:8081"

        # 422 from FastAPI validation still includes CORS headers
        r422 = tc.post(
            "/ask",
            headers={
                "Origin": "http://localhost:8081",
                "X-App-Token": "secret-local-token",
            },
            json={"question": "Which room?", "language": "ru", "context": {}},
        )
        assert r422.status_code == 422
        assert r422.headers.get("access-control-allow-origin") == "http://localhost:8081"

        # Disallowed origin never receives Access-Control-Allow-Origin even on 401
        evil_401 = tc.post(
            "/ask",
            headers={"Origin": "https://evil.example.com"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert evil_401.status_code == 401
        assert "access-control-allow-origin" not in evil_401.headers


def test_cors_exact_lan_origin_for_expo_web() -> None:
    lan_origin = "http://192.168.1.50:8081"
    other_lan_origin = "http://192.168.1.99:8081"
    settings = Settings(
        AI_PROVIDER="mock",
        HOST="0.0.0.0",
        LOCAL_APP_TOKEN="secret-lan-token",
        ENABLE_DOCS=False,
        CORS_ORIGINS=f"http://localhost:8081,{lan_origin}",
    )
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        preflight = tc.options(
            "/analyze",
            headers={
                "Origin": lan_origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type, X-App-Token",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == lan_origin

        r401 = tc.post(
            "/ask",
            headers={"Origin": lan_origin},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r401.status_code == 401
        assert r401.headers.get("access-control-allow-origin") == lan_origin

        disallowed = tc.post(
            "/ask",
            headers={"Origin": other_lan_origin},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert disallowed.status_code == 401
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
