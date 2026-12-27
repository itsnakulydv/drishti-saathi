"""Tests for POST /analyze image validation, formats, limits, and bilingual mock output."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.conftest import make_image_bytes


@pytest.mark.parametrize(
    ("fmt", "ext", "mime"),
    [
        ("JPEG", "notice.jpg", "image/jpeg"),
        ("PNG", "notice.png", "image/png"),
        ("WEBP", "notice.webp", "image/webp"),
    ],
)
def test_analyze_valid_formats_english(client: TestClient, fmt: str, ext: str, mime: str) -> None:
    img = make_image_bytes(fmt)
    resp = client.post(
        "/analyze",
        files={"image": (ext, img, mime)},
        data={"language": "en"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert set(body.keys()) == {
        "success",
        "language",
        "description",
        "extracted_text",
        "important_details",
        "action_summary",
        "spoken_response",
        "uncertainty",
    }
    assert body["success"] is True
    assert body["language"] == "en"
    assert isinstance(body["important_details"], list)
    assert all(isinstance(item, str) for item in body["important_details"])
    assert any("MOCK MODE" in item for item in body["uncertainty"])


def test_analyze_hindi_response(client: TestClient) -> None:
    img = make_image_bytes("PNG")
    resp = client.post(
        "/analyze",
        files={"image": ("hindi.png", img, "image/png")},
        data={"language": "hi"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["language"] == "hi"
    assert "[MOCK MODE]" in body["spoken_response"]
    assert "Room 204" in body["spoken_response"]
    assert any("\u0900" <= ch <= "\u097f" for ch in body["spoken_response"])
    assert any("\u0900" <= ch <= "\u097f" for ch in body["description"])
    assert any("\u0900" <= ch <= "\u097f" for ch in body["action_summary"])


def test_analyze_rejects_empty_file(client: TestClient) -> None:
    resp = client.post(
        "/analyze",
        files={"image": ("empty.jpg", b"", "image/jpeg")},
        data={"language": "en"},
    )
    assert resp.status_code == 400
    assert resp.json()["success"] is False


def test_analyze_rejects_corrupt_or_spoofed_text_file(client: TestClient) -> None:
    resp = client.post(
        "/analyze",
        files={"image": ("fake.jpg", b"not-an-image-at-all", "image/jpeg")},
        data={"language": "en"},
    )
    assert resp.status_code == 400
    assert resp.json()["success"] is False


def test_analyze_rejects_unsupported_gif_even_with_jpg_extension(client: TestClient) -> None:
    gif_bytes = make_image_bytes("GIF")
    resp = client.post(
        "/analyze",
        files={"image": ("spoofed.jpg", gif_bytes, "image/jpeg")},
        data={"language": "en"},
    )
    assert resp.status_code == 400
    assert "GIF" in resp.json()["detail"]


def test_analyze_rejects_oversized_upload() -> None:
    settings = Settings(AI_PROVIDER="mock", MAX_IMAGE_SIZE_MB=1)
    app = create_app(settings=settings)
    oversized = b"x" * (1024 * 1024 + 10)
    with TestClient(app) as tc:
        resp = tc.post(
            "/analyze",
            files={"image": ("big.png", oversized, "image/png")},
            data={"language": "en"},
        )
    assert resp.status_code == 413
    assert resp.json()["success"] is False


def test_analyze_rejects_oversized_dimensions() -> None:
    settings = Settings(AI_PROVIDER="mock", MAX_IMAGE_DIMENSION=100)
    app = create_app(settings=settings)
    wide_img = make_image_bytes("PNG", size=(150, 50))
    with TestClient(app) as tc:
        resp = tc.post(
            "/analyze",
            files={"image": ("wide.png", wide_img, "image/png")},
            data={"language": "en"},
        )
    assert resp.status_code == 400
    assert "exceed maximum" in resp.json()["detail"]


def test_analyze_rejects_invalid_language(client: TestClient) -> None:
    img = make_image_bytes("PNG")
    resp = client.post(
        "/analyze",
        files={"image": ("test.png", img, "image/png")},
        data={"language": "ru"},
    )
    assert resp.status_code == 422
    assert resp.json()["success"] is False
