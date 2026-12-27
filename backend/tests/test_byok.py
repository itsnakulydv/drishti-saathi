"""Tests for request-scoped BYOK (Bring Your Own Key) Google Gemini provider & routing."""

from __future__ import annotations

import asyncio
import json
import os
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.gemini_byok_provider import GeminiBYOKProvider
from tests.conftest import make_image_bytes


def _gemini_generate_response(payload: dict) -> httpx.Response:
    return httpx.Response(
        status_code=200,
        json={
            "candidates": [
                {
                    "content": {
                        "parts": [{"text": json.dumps(payload, ensure_ascii=False)}],
                    }
                }
            ]
        },
    )


def _mock_httpx_client(handler) -> MagicMock:
    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=None)
    client.get = AsyncMock(side_effect=handler)
    client.post = AsyncMock(side_effect=handler)
    return client


def test_byok_rejects_invalid_provider_and_invalid_key_without_echoing_secret() -> None:
    app = create_app(settings=Settings(AI_PROVIDER="mock"))
    bad_secret = "short key\nwith_secret_999"
    with TestClient(app) as tc:
        bad_provider = tc.post(
            "/ask",
            headers={"X-AI-Provider": "openai", "X-AI-Provider-Key": "AIzaSyValidLengthKey1234"},
            json={"question": "Room?", "language": "en", "context": {}},
        )
        assert bad_provider.status_code == 422

        bad_key = tc.post(
            "/ask",
            headers={"X-AI-Provider": "google_gemini", "X-AI-Provider-Key": "short"},
            json={"question": "Room?", "language": "en", "context": {}},
        )
        assert bad_key.status_code == 401
        assert "short" not in bad_key.text

        bad_ws = tc.post(
            "/ai/provider/test",
            headers={"X-AI-Provider-Key": bad_secret},
            json={"provider": "google_gemini"},
        )
        assert bad_ws.status_code == 401
        assert "with_secret_999" not in bad_ws.text

        bad_model = tc.post(
            "/ask",
            headers={
                "X-AI-Provider": "google_gemini",
                "X-AI-Provider-Key": "AIzaSyValidLengthKey1234",
                "X-AI-Model": "invalid model!!",
            },
            json={"question": "Room?", "language": "en", "context": {}},
        )
        assert bad_model.status_code == 422


def test_byok_provider_test_endpoint_uses_header_and_never_leaks_key() -> None:
    secret_key = "AIzaSyTestSecretKey_1234567890"
    app = create_app(settings=Settings(AI_PROVIDER="mock"))

    seen_urls: list[str] = []
    seen_headers: list[dict[str, str]] = []

    async def fake_get(url: str, headers: dict[str, str] | None = None, **_: object) -> httpx.Response:
        seen_urls.append(url)
        seen_headers.append(dict(headers or {}))
        return httpx.Response(
            status_code=200,
            json={
                "models": [
                    {
                        "name": "models/gemini-3.8-flash",
                        "supportedGenerationMethods": ["generateContent"],
                    }
                ]
            },
        )

    mock_client = _mock_httpx_client(fake_get)
    with patch("httpx.AsyncClient", return_value=mock_client), TestClient(app) as tc:
        resp = tc.post(
            "/ai/provider/test",
            headers={"X-AI-Provider-Key": secret_key},
            json={"provider": "google_gemini", "model": "gemini-3.8-flash"},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["status"] == "connected"
    assert body["configured_model"] == "gemini-3.8-flash"
    assert "gemini-3.8-flash" in body["supported_models"]
    assert secret_key not in resp.text
    assert secret_key not in seen_urls[0]
    assert "?key=" not in seen_urls[0]
    assert seen_headers[0]["x-goog-api-key"] == secret_key
    assert secret_key not in repr(GeminiBYOKProvider(api_key=secret_key))


def test_byok_concurrent_requests_with_different_keys_have_zero_cross_contamination() -> None:
    key_a = "AIzaSyUserAKey_1111111111"
    key_b = "AIzaSyUserBKey_2222222222"
    app = create_app(settings=Settings(AI_PROVIDER="mock", RATE_LIMIT_PER_MINUTE=50))
    os_env_before = dict(os.environ)

    async def fake_post(
        url: str,
        headers: dict[str, str] | None = None,
        json: dict | None = None,
        **_: object,
    ) -> httpx.Response:
        await asyncio.sleep(0.02)
        used_key = (headers or {}).get("x-goog-api-key", "")
        if used_key == key_a:
            return _gemini_generate_response(
                {
                    "answer": "Answer for User A",
                    "spoken_response": "Spoken A",
                    "uncertainty": [],
                }
            )
        if used_key == key_b:
            return _gemini_generate_response(
                {
                    "answer": "Answer for User B",
                    "spoken_response": "Spoken B",
                    "uncertainty": [],
                }
            )
        return httpx.Response(status_code=401, json={"error": {"message": "Invalid key"}})

    mock_client = _mock_httpx_client(fake_post)

    real_async_client = httpx.AsyncClient

    async def run_concurrent() -> tuple[httpx.Response, httpx.Response]:
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with real_async_client(transport=transport, base_url="http://127.0.0.1:8000") as ac:
                return await asyncio.gather(
                    ac.post(
                        "/ask",
                        headers={"X-AI-Provider": "google_gemini", "X-AI-Provider-Key": key_a},
                        json={"question": "Room?", "language": "en", "context": {}},
                    ),
                    ac.post(
                        "/ask",
                        headers={"X-AI-Provider": "google_gemini", "X-AI-Provider-Key": key_b},
                        json={"question": "Room?", "language": "en", "context": {}},
                    ),
                )

    with patch("app.providers.gemini_byok_provider.httpx.AsyncClient", return_value=mock_client):
        resp_a, resp_b = asyncio.run(run_concurrent())

    assert resp_a.status_code == 200
    assert resp_b.status_code == 200
    assert resp_a.json()["answer"] == "Answer for User A"
    assert resp_b.json()["answer"] == "Answer for User B"
    assert key_a not in resp_b.text
    assert key_b not in resp_a.text
    assert dict(os.environ) == os_env_before


def test_byok_error_mappings_and_no_fallback_to_mock() -> None:
    key = "AIzaSyValidLengthKey1234"
    app = create_app(settings=Settings(AI_PROVIDER="mock"))

    scenarios = [
        (httpx.TimeoutException("timed out"), 504),
        (httpx.Response(status_code=429, json={"error": {"message": "Quota exceeded"}}), 429),
        (httpx.Response(status_code=400, json={"error": {"message": "Unsupported model"}}), 400),
        (httpx.Response(status_code=200, text="not-valid-json"), 502),
    ]

    for outcome, expected_status in scenarios:
        async def fake_post(*_: object, **__: object):
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

        mock_client = _mock_httpx_client(fake_post)
        with patch("httpx.AsyncClient", return_value=mock_client), TestClient(app) as tc:
            resp = tc.post(
                "/ask",
                headers={"X-AI-Provider": "google_gemini", "X-AI-Provider-Key": key},
                json={"question": "Room?", "language": "en", "context": {}},
            )
        assert resp.status_code == expected_status
        assert resp.json()["success"] is False
        assert "[MOCK MODE]" not in resp.text
        assert key not in resp.text


def test_byok_rejects_plain_http_on_non_loopback_host() -> None:
    app = create_app(
        settings=Settings(
            AI_PROVIDER="mock",
            HOST="0.0.0.0",
            LOCAL_APP_TOKEN="lan-app-token",
            REQUIRE_HTTPS_FOR_BYOK_NON_LOOPBACK=True,
        )
    )
    with TestClient(app, base_url="http://192.168.1.50:8000") as tc:
        resp = tc.post(
            "/ask",
            headers={
                "X-App-Token": "lan-app-token",
                "X-AI-Provider": "google_gemini",
                "X-AI-Provider-Key": "AIzaSyValidLengthKey1234",
            },
            json={"question": "Room?", "language": "en", "context": {}},
        )
    assert resp.status_code == 403
    assert "HTTPS" in resp.json()["detail"]


def test_byok_does_not_break_default_mock_provider() -> None:
    app = create_app(settings=Settings(AI_PROVIDER="mock"))
    img = make_image_bytes("PNG")
    with TestClient(app) as tc:
        r_analyze = tc.post(
            "/analyze",
            files={"image": ("notice.png", img, "image/png")},
            data={"language": "en"},
        )
        assert r_analyze.status_code == 200
        assert "[MOCK MODE]" in r_analyze.json()["description"]
