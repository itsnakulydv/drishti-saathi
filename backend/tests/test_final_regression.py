"""Final regression tests for frontend /ask context, OCR_TIMEOUT_SECONDS, /languages, and 10-lang MockProvider."""

from __future__ import annotations

import asyncio
from unittest.mock import patch

import pytesseract
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.languages import SUPPORTED_LANGUAGE_CODES
from app.main import create_app
from app.schemas import AskRequest
from app.services.ocr import TesseractOCRService
from app.validators import validate_ask_payload
from tests.conftest import make_image_bytes

_ROOM_QUESTIONS: dict[str, str] = {
    "en": "Which room should I go to?",
    "zh": "我应该去哪个房间？",
    "hi": "मुझे किस कमरे में जाना है?",
    "es": "¿A qué sala debo ir?",
    "ar": "إلى أي غرفة يجب أن أذهب؟",
    "fr": "Dans quelle salle dois-je aller ?",
    "bn": "আমাকে কোন রুমে যেতে হবে?",
    "pt": "Para qual sala devo ir?",
    "id": "Saya harus pergi ke ruang mana?",
    "ur": "مجھے کس کمرے میں جانا ہے؟",
}


# --- 1. Frontend /ask context compatibility & validation ---


def test_ask_accepts_frontend_language_and_conversation_history(client: TestClient) -> None:
    payload = AskRequest(
        question="मुझे किस कमरे में जाना है?",
        language="hi",
        context={
            "language": "hi",
            "important_details": ["कमरा: 204"],
            "conversation_history": [
                {"role": "user", "text": "यह किस विभाग का नोटिस है?"},
                {"role": "assistant", "text": "यह कार्डियोलॉजी विभाग का नोटिस है।"},
            ],
        },
    )
    sanitized = validate_ask_payload(payload, Settings())
    assert "conversation_history" not in sanitized
    assert sanitized["language"] == "hi"
    assert sanitized["history"] == [
        {"role": "user", "content": "यह किस विभाग का नोटिस है?"},
        {"role": "assistant", "content": "यह कार्डियोलॉजी विभाग का नोटिस है।"},
    ]

    resp = client.post(
        "/ask",
        json={
            "question": "मुझे किस कमरे में जाना है?",
            "language": "hi",
            "context": {
                "language": "hi",
                "important_details": ["कमरा: 204"],
                "conversation_history": [
                    {"role": "user", "text": "कौन सा विभाग है?"},
                ],
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "204" in body["spoken_response"]
    assert "[MOCK MODE]" not in body["spoken_response"]


def test_ask_rejects_invalid_context_language_and_duplicate_or_malformed_history(
    client: TestClient,
) -> None:
    bad_lang = client.post(
        "/ask",
        json={"question": "Room?", "language": "en", "context": {"language": "ru"}},
    )
    assert bad_lang.status_code == 422

    both_histories = client.post(
        "/ask",
        json={
            "question": "Room?",
            "language": "en",
            "context": {
                "history": [{"role": "user", "content": "Hi"}],
                "conversation_history": [{"role": "user", "text": "Hi"}],
            },
        },
    )
    assert both_histories.status_code == 422

    malformed_conv = client.post(
        "/ask",
        json={
            "question": "Room?",
            "language": "en",
            "context": {
                "conversation_history": [{"role": "user", "text": "   "}],
            },
        },
    )
    assert malformed_conv.status_code == 422

    oversized_conv = client.post(
        "/ask",
        json={
            "question": "Room?",
            "language": "en",
            "context": {
                "conversation_history": [{"role": "user", "text": "x" * 1001}],
            },
        },
    )
    assert oversized_conv.status_code == 422


# --- 2. OCR_TIMEOUT_SECONDS ---


def test_ocr_timeout_seconds_config_and_pytesseract_call() -> None:
    assert Settings().OCR_TIMEOUT_SECONDS == 15

    for invalid in (0, -1, 999):
        with pytest.raises(ValidationError):
            Settings(OCR_TIMEOUT_SECONDS=invalid)

    svc = TesseractOCRService(Settings(OCR_TIMEOUT_SECONDS=42))
    img = make_image_bytes("PNG")
    with (
        patch("shutil.which", return_value="C:\\tesseract.exe"),
        patch("pytesseract.get_languages", return_value=["eng"]),
        patch("pytesseract.image_to_string", return_value="Room 204") as ocr_mock,
    ):
        res = asyncio.run(svc.extract_text(img, language="en"))
    assert res.has_readable_text is True
    assert ocr_mock.call_args.kwargs["timeout"] == 42


# --- 3. /languages OCR availability across mock & antigravity_cli ---


@pytest.mark.parametrize("provider_mode", ["mock", "antigravity_cli"])
def test_languages_ocr_availability_across_providers_and_custom_cmd(provider_mode: str) -> None:
    custom_cmd = r"C:\Custom\tesseract.exe"
    original_cmd = pytesseract.pytesseract.tesseract_cmd

    app = create_app(settings=Settings(AI_PROVIDER=provider_mode, TESSERACT_CMD=custom_cmd))
    with (
        patch("shutil.which", side_effect=lambda target: custom_cmd if target == custom_cmd else None),
        patch("pytesseract.get_languages", return_value=["eng", "hin", "urd"]),
        TestClient(app) as tc,
    ):
        resp = tc.get("/languages")
    assert resp.status_code == 200
    assert pytesseract.pytesseract.tesseract_cmd == original_cmd
    by_code = {item["code"]: item for item in resp.json()["languages"]}
    assert by_code["en"]["ocr_available"] is True
    assert by_code["hi"]["ocr_available"] is True
    assert by_code["ur"]["ocr_available"] is True
    assert by_code["zh"]["ocr_available"] is False
    assert custom_cmd not in resp.text

    # Missing executable -> all False
    app_missing = create_app(settings=Settings(AI_PROVIDER=provider_mode))
    with patch("shutil.which", return_value=None), TestClient(app_missing) as tc:
        resp_missing = tc.get("/languages")
    assert resp_missing.status_code == 200
    assert all(item["ocr_available"] is False for item in resp_missing.json()["languages"])


# --- 4. All 10 languages in MockProvider: clean TTS & localized fields ---


@pytest.mark.parametrize("lang", SUPPORTED_LANGUAGE_CODES)
def test_mock_provider_all_10_languages_clean_tts_and_natural_followup(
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
    assert "[MOCK MODE]" not in a_body["spoken_response"]
    assert len(a_body["important_details"]) >= 4
    assert len(a_body["uncertainty"]) >= 1
    assert "City Hospital OPD Notice" in a_body["extracted_text"]

    ask_resp = client.post(
        "/ask",
        json={
            "question": _ROOM_QUESTIONS[lang],
            "language": lang,
            "context": {
                "language": lang,
                "important_details": a_body["important_details"],
                "extracted_text": a_body["extracted_text"],
            },
        },
    )
    assert ask_resp.status_code == 200
    q_body = ask_resp.json()
    assert "[MOCK MODE]" not in q_body["spoken_response"]
    assert "204" in q_body["spoken_response"]
