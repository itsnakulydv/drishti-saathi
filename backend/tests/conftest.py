"""Shared pytest fixtures and image byte helpers."""

from __future__ import annotations

from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.main import create_app


def make_image_bytes(
    fmt: str = "PNG",
    size: tuple[int, int] = (120, 80),
    color: tuple[int, int, int] = (240, 240, 240),
) -> bytes:
    """Create valid in-memory image bytes in the specified Pillow format."""
    buf = BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture()
def mock_settings() -> Settings:
    """Return deterministic Settings configured for explicit mock mode."""
    return Settings(
        AI_PROVIDER="mock",
        CORS_ORIGINS="http://localhost:3000,http://localhost:5173",
        RATE_LIMIT_PER_MINUTE=50,
    )


@pytest.fixture()
def client(mock_settings: Settings) -> TestClient:
    """Return a TestClient using explicit MockProvider."""
    app = create_app(settings=mock_settings)
    with TestClient(app) as test_client:
        yield test_client
