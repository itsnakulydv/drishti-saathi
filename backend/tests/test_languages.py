"""Tests for Top 10 Global Languages registry, GET /languages, multilingual /analyze, /ask, and OCR."""

from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.languages import SUPPORTED_LANGUAGE_CODES, get_language_spec, list_language_specs
from app.main import create_app
from app.providers.base import ProviderUnavailableError
from app.services.ocr import OCRResult, TesseractOCRService
from tests.conftest import make_image_bytes

EXPECTED_RANK_ORDER = ["en", "zh", "hi", "es", "ar", "fr", "bn", "pt", "id", "ur"]


def _has_range(text: str, start: str, end: str) -> bool:
    return any(start <= ch <= end for ch in text)


def test_language_registry_ethnologue_top_10_invariants() -> None:
    specs = list_language_specs()
    assert len(specs) == 10
    codes = [s.code for s in specs]
    assert codes == EXPECTED_RANK_ORDER
    assert len(set(codes)) == 10
    assert [s.rank for s in specs] == list(range(1, 11))
    assert list(SUPPORTED_LANGUAGE_CODES) == EXPECTED_RANK_ORDER

    for spec in specs:
        assert get_language_spec(spec.code) == spec
        if spec.code in {"ar", "ur"}:
            assert spec.direction == "rtl"
        else:
            assert spec.direction == "ltr"

    with pytest.raises(ValueError):
        get_language_spec("ru")


def test_get_languages_returns_rank_order_and_honest_ocr_available() -> None:
    # When tesseract is not installed, ocr_available is False for all 10 languages
    app = create_app(settings=Settings(AI_PROVIDER="mock"))
    with patch("shutil.which", return_value=None), TestClient(app) as tc:
        resp = tc.get("/languages")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["languages"]) == 10
    assert [item["code"] for item in body["languages"]] == EXPECTED_RANK_ORDER
    assert [item["rank"] for item in body["languages"]] == list(range(1, 11))
    assert all(item["ocr_available"] is False for item in body["languages"])

    # When only eng + hin + ara are installed, only en, hi, ar have ocr_available=True
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["eng", "hin", "ara"]),
        TestClient(app) as tc,
    ):
        resp_partial = tc.get("/languages")
    assert resp_partial.status_code == 200
    by_code = {item["code"]: item for item in resp_partial.json()["languages"]}
    assert by_code["en"]["ocr_available"] is True
    assert by_code["hi"]["ocr_available"] is True
    assert by_code["ar"]["ocr_available"] is True
    assert by_code["zh"]["ocr_available"] is False
    assert by_code["ur"]["ocr_available"] is False
    assert "C:\\" not in resp_partial.text


@pytest.mark.parametrize("lang", EXPECTED_RANK_ORDER)
def test_analyze_and_ask_all_10_languages_native_scripts_and_identifiers(
    client: TestClient, lang: str
) -> None:
    img = make_image_bytes("PNG")
    analyze_resp = client.post(
        "/analyze",
        files={"image": ("notice.png", img, "image/png")},
        data={"language": lang},
    )
    assert analyze_resp.status_code == 200
    a_body = analyze_resp.json()
    assert a_body["language"] == lang
    # extracted_text is never translated
    assert "City Hospital OPD Notice" in a_body["extracted_text"]
    assert "Room: 204 (Second Floor)" in a_body["extracted_text"]
    # Identifiers preserved verbatim
    assert "204" in a_body["action_summary"]
    assert "10:00 AM" in a_body["action_summary"]
    assert "1:00 PM" in a_body["action_summary"]

    # Native script assertions
    if lang == "zh":
        assert _has_range(a_body["spoken_response"], "\u4e00", "\u9fff")
    elif lang == "hi":
        assert _has_range(a_body["spoken_response"], "\u0900", "\u097f")
    elif lang in {"ar", "ur"}:
        assert _has_range(a_body["spoken_response"], "\u0600", "\u06ff")
    elif lang == "bn":
        assert _has_range(a_body["spoken_response"], "\u0980", "\u09ff")

    # Follow-up /ask for Room 204 and timings
    ask_room = client.post(
        "/ask",
        json={
            "question": "Which room?",
            "language": lang,
            "context": {
                "important_details": a_body["important_details"],
                "extracted_text": a_body["extracted_text"],
            },
        },
    )
    assert ask_room.status_code == 200
    assert "204" in ask_room.json()["spoken_response"]

    ask_time = client.post(
        "/ask",
        json={
            "question": "What is the time?",
            "language": lang,
            "context": {
                "important_details": a_body["important_details"],
            },
        },
    )
    assert ask_time.status_code == 200
    assert "10:00 AM - 1:00 PM" in ask_time.json()["spoken_response"]


@pytest.mark.parametrize("lang", EXPECTED_RANK_ORDER)
def test_empty_ocr_localized_for_all_10_languages(lang: str) -> None:
    app = create_app(settings=Settings(AI_PROVIDER="antigravity_cli"))
    img = make_image_bytes("PNG")
    with (
        patch(
            "app.services.ocr.TesseractOCRService.extract_text",
            new=AsyncMock(return_value=OCRResult(text="", has_readable_text=False)),
        ),
        patch("asyncio.create_subprocess_exec", new=AsyncMock()) as exec_mock,
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/analyze",
            files={"image": ("blank.png", img, "image/png")},
            data={"language": lang},
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["language"] == lang
    assert body["extracted_text"] == ""
    assert len(body["uncertainty"]) >= 1
    exec_mock.assert_not_called()

    if lang == "zh":
        assert _has_range(body["spoken_response"], "\u4e00", "\u9fff")
    elif lang == "hi":
        assert _has_range(body["spoken_response"], "\u0900", "\u097f")
    elif lang in {"ar", "ur"}:
        assert _has_range(body["spoken_response"], "\u0600", "\u06ff")
    elif lang == "bn":
        assert _has_range(body["spoken_response"], "\u0980", "\u09ff")


@pytest.mark.parametrize("bad_lang", ["ru", "de", "ja", "hinglish"])
def test_unsupported_language_codes_return_422(client: TestClient, bad_lang: str) -> None:
    img = make_image_bytes("PNG")
    r_analyze = client.post(
        "/analyze",
        files={"image": ("test.png", img, "image/png")},
        data={"language": bad_lang},
    )
    assert r_analyze.status_code == 422

    r_ask = client.post(
        "/ask",
        json={"question": "Which room?", "language": bad_lang, "context": {}},
    )
    assert r_ask.status_code == 422


def test_ocr_uses_lang_plus_eng_combo_and_fails_closed_when_pack_missing() -> None:
    svc = TesseractOCRService(Settings())
    img = make_image_bytes("PNG")

    # Both chi_sim and eng installed -> chi_sim+eng
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["eng", "chi_sim"]),
        patch("pytesseract.image_to_string", return_value="204室\nRoom 204") as ocr_mock,
    ):
        res = asyncio.run(svc.extract_text(img, language="zh"))
    assert ocr_mock.call_args.kwargs["lang"] == "chi_sim+eng"
    assert res.has_readable_text is True

    # Only ara installed (no eng) -> ara alone
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["ara"]),
        patch("pytesseract.image_to_string", return_value="الغرفة ٢٠٤") as ocr_mock,
    ):
        res_rtl = asyncio.run(svc.extract_text(img, language="ar"))
    assert ocr_mock.call_args.kwargs["lang"] == "ara"
    assert res_rtl.has_readable_text is True
    assert "الغرفة" in res_rtl.text

    # Missing urd pack (even though eng is installed) -> 503, never falls back to eng
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["eng"]),
    ):
        with pytest.raises(ProviderUnavailableError, match="urd"):
            asyncio.run(svc.extract_text(img, language="ur"))
