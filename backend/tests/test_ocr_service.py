"""Unit tests for TesseractOCRService."""

from __future__ import annotations

import asyncio
from io import BytesIO
from unittest.mock import patch

import pytest
from PIL import Image
from pytesseract import TesseractError, TesseractNotFoundError

from app.config import Settings
from app.providers.base import ProviderTimeoutError, ProviderUnavailableError
from app.services.ocr import TesseractOCRService, _preprocess_for_ocr
from tests.conftest import make_image_bytes


def test_ocr_extracts_english_and_hindi_text() -> None:
    svc = TesseractOCRService(Settings(OCR_LANGUAGES="eng+hin"))
    img = make_image_bytes("PNG")
    with patch("pytesseract.image_to_string", return_value="Room 204\nकमरा 204\n"):
        result = asyncio.run(svc.extract_text(img))
    assert result.has_readable_text is True
    assert "Room 204" in result.text
    assert "कमरा 204" in result.text


def test_ocr_handles_empty_text() -> None:
    svc = TesseractOCRService(Settings())
    img = make_image_bytes("PNG")
    with patch("pytesseract.image_to_string", return_value="   \n  "):
        result = asyncio.run(svc.extract_text(img))
    assert result.has_readable_text is False
    assert result.text == ""


def test_ocr_missing_tesseract_raises_503() -> None:
    svc = TesseractOCRService(Settings())
    img = make_image_bytes("PNG")
    with patch("pytesseract.image_to_string", side_effect=TesseractNotFoundError()):
        with pytest.raises(ProviderUnavailableError):
            asyncio.run(svc.extract_text(img))


def test_ocr_timeout_raises_504() -> None:
    svc = TesseractOCRService(Settings())
    img = make_image_bytes("PNG")
    with patch("pytesseract.image_to_string", side_effect=RuntimeError("Tesseract process timeout")) as mock_ocr:
        with pytest.raises(ProviderTimeoutError):
            asyncio.run(svc.extract_text(img))
    assert mock_ocr.call_args.kwargs["timeout"] == 15


def test_ocr_is_available_false_when_hin_language_missing() -> None:
    svc = TesseractOCRService(Settings(OCR_LANGUAGES="eng+hin"))
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["eng"]),
    ):
        assert svc.is_available() is False


def test_ocr_tesseract_error_raises_503() -> None:
    svc = TesseractOCRService(Settings(OCR_LANGUAGES="eng+hin"))
    img = make_image_bytes("PNG")
    with patch("pytesseract.image_to_string", side_effect=TesseractError(1, "Error opening data file hin.traineddata")):
        with pytest.raises(ProviderUnavailableError):
            asyncio.run(svc.extract_text(img))


def test_ocr_applies_exif_transpose() -> None:
    svc = TesseractOCRService(Settings())
    buf = BytesIO()
    img = Image.new("RGB", (40, 20), color=(255, 255, 255))
    exif = Image.Exif()
    exif[274] = 6  # Orientation: 90 degrees CW -> transposed to 20x40
    img.save(buf, format="JPEG", exif=exif)
    observed_sizes: list[tuple[int, int]] = []

    def fake_ocr(pil_img: Image.Image, **_: object) -> str:
        observed_sizes.append(pil_img.size)
        return "Room 204"

    with patch("pytesseract.image_to_string", side_effect=fake_ocr) as mock_ocr:
        result = asyncio.run(svc.extract_text(buf.getvalue()))

    assert result.has_readable_text is True
    assert observed_sizes == [(40, 80)]
    assert mock_ocr.call_args.kwargs["config"] == "--psm 6"


def test_preprocess_for_ocr_grayscale_autocontrast_and_upscale() -> None:
    # Low-contrast small RGB image (100x50) should become grayscale, stretched, and 2x upscaled
    small_img = Image.new("RGB", (100, 50), color=(100, 100, 100))
    for x in range(10):
        for y in range(10):
            small_img.putpixel((x, y), (150, 150, 150))

    processed = _preprocess_for_ocr(small_img)
    try:
        assert processed.mode == "L"
        assert processed.size == (200, 100)
        lo, hi = processed.getextrema()
        assert lo == 0
        assert hi == 255
    finally:
        processed.close()
        small_img.close()


def test_preprocess_for_ocr_does_not_upscale_large_image() -> None:
    large_img = Image.new("RGB", (900, 900), color=(200, 200, 200))
    processed_large = _preprocess_for_ocr(large_img)
    try:
        assert processed_large.mode == "L"
        assert processed_large.size == (900, 900)
    finally:
        processed_large.close()
        large_img.close()

    # Also skip upscale when max_dim * 2 > 4096 even if min_dim < 800
    wide_img = Image.new("RGB", (3000, 400), color=(200, 200, 200))
    processed_wide = _preprocess_for_ocr(wide_img)
    try:
        assert processed_wide.mode == "L"
        assert processed_wide.size == (3000, 400)
    finally:
        processed_wide.close()
        wide_img.close()
