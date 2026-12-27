"""Unit tests for AntigravityCLIProvider (mocked subprocess & OCR, zero live quota)."""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.antigravity_cli_provider import (
    _MAX_PROMPT_CHARS,
    _MAX_STREAM_BYTES,
    AntigravityCLIProvider,
    _build_minimal_subprocess_env,
)
from app.providers.base import ProviderError, ProviderTimeoutError, ProviderUnavailableError
from app.schemas import ModelAskPayload
from app.services.ocr import OCRResult, TesseractOCRService
from tests.conftest import make_image_bytes


class _FakeStreamReader:
    """Minimal async stream reader supporting chunked .read(n) calls."""

    def __init__(self, data: bytes) -> None:
        self._data = data
        self._offset = 0

    async def read(self, n: int = -1) -> bytes:
        if self._offset >= len(self._data):
            return b""
        if n <= 0:
            chunk = self._data[self._offset :]
            self._offset = len(self._data)
            return chunk
        chunk = self._data[self._offset : self._offset + n]
        self._offset += len(chunk)
        return chunk


def _mock_process(
    returncode: int | None,
    stdout: bytes,
    stderr: bytes = b"",
    pid: int = 43210,
) -> MagicMock:
    proc = MagicMock()
    proc.pid = pid
    proc.returncode = returncode
    proc.stdout = _FakeStreamReader(stdout)
    proc.stderr = _FakeStreamReader(stderr)
    proc.wait = AsyncMock(return_value=returncode if returncode is not None else 0)
    proc.kill = MagicMock()
    return proc


def test_cli_analyze_uses_ocr_and_structured_json_without_continue_flag() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=0)
    app = create_app(settings=settings)
    img = make_image_bytes("PNG")

    cli_envelope = {
        "status": "success",
        "structured_output": {
            "description": "Cardiology OPD notice.",
            "extracted_text": "Room 204",
            "important_details": ["Room: 204"],
            "action_summary": "Go to Room 204.",
            "spoken_response": "Go to Room 204.",
            "uncertainty": [],
        },
    }
    proc = _mock_process(0, json.dumps(cli_envelope).encode("utf-8"))

    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch(
            "app.services.ocr.TesseractOCRService.extract_text",
            new=AsyncMock(return_value=OCRResult(text="Room 204", has_readable_text=True)),
        ),
        patch("asyncio.create_subprocess_exec", new=AsyncMock(return_value=proc)) as exec_mock,
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/analyze",
            files={"image": ("notice.png", img, "image/png")},
            data={"language": "en"},
        )

    assert resp.status_code == 200
    assert resp.json()["important_details"] == ["Room: 204"]
    called_args = exec_mock.call_args.args
    assert "--continue" not in called_args
    assert "--conversation" not in called_args
    assert "--sandbox" in called_args
    assert "--json-schema" in called_args
    assert "gemini-4-hydrogen" in called_args


def test_cli_empty_ocr_skips_hydrogen_and_returns_devanagari_hindi() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli")
    app = create_app(settings=settings)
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
            data={"language": "hi"},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["extracted_text"] == ""
    assert any("OCR" in u for u in body["uncertainty"])
    assert any("\u0900" <= ch <= "\u097f" for ch in body["spoken_response"])
    exec_mock.assert_not_called()


def test_cli_timeout_returns_504_and_runs_windows_taskkill_no_retry() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=2, AI_TIMEOUT_SECONDS=5)
    app = create_app(settings=settings)

    proc = _mock_process(None, b"", pid=9988)
    killer_proc = _mock_process(0, b"")

    async def slow_read(_: int = -1) -> bytes:
        await asyncio.sleep(10)
        return b""

    proc.stdout.read = slow_read  # type: ignore[method-assign]

    exec_mock = AsyncMock(side_effect=[proc, killer_proc])

    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch("sys.platform", "win32"),
        patch("asyncio.create_subprocess_exec", new=exec_mock),
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/ask",
            json={"question": "Which room?", "language": "en", "context": {"description": "Room 204"}},
        )

    assert resp.status_code == 504
    assert resp.json()["success"] is False
    # 1 agy launch (no retries on timeout) + 1 taskkill /F /T /PID 9988
    assert exec_mock.call_count == 2
    assert exec_mock.call_args_list[1].args == ("taskkill", "/F", "/T", "/PID", "9988")


def test_cli_cancelled_error_terminates_process_before_tempdir_cleanup() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=0)
    provider = AntigravityCLIProvider(settings, TesseractOCRService(settings))
    proc = _mock_process(None, b"", pid=7766)
    killer_proc = _mock_process(0, b"")
    schema_path = Path(__file__).resolve().parent.parent / "app" / "json_schemas" / "ask_output.json"

    async def run_and_cancel() -> None:
        with (
            patch("sys.platform", "win32"),
            patch("asyncio.create_subprocess_exec", new=AsyncMock(side_effect=[proc, killer_proc])) as exec_mock,
            patch.object(provider, "_read_bounded_streams", side_effect=asyncio.CancelledError()),
        ):
            with pytest.raises(asyncio.CancelledError):
                await provider._invoke_cli_once("prompt", schema_path, ModelAskPayload)
            assert exec_mock.call_args_list[1].args == ("taskkill", "/F", "/T", "/PID", "7766")

    asyncio.run(run_and_cancel())


def test_cli_auth_error_returns_503_no_retry_no_mock_fallback() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=2)
    app = create_app(settings=settings)
    proc = _mock_process(1, b"", stderr=b"Error: User is not authenticated. Please login.")
    exec_mock = AsyncMock(return_value=proc)

    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch("asyncio.create_subprocess_exec", new=exec_mock),
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/ask",
            json={"question": "Which room?", "language": "en", "context": {}},
        )

    assert resp.status_code == 503
    assert resp.json()["success"] is False
    assert exec_mock.call_count == 1  # No retries on ProviderUnavailableError


def test_cli_invalid_json_returns_502() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=0)
    app = create_app(settings=settings)
    proc = _mock_process(0, b"not-json-at-all")

    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch("asyncio.create_subprocess_exec", new=AsyncMock(return_value=proc)),
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/ask",
            json={"question": "Which room?", "language": "en", "context": {}},
        )

    assert resp.status_code == 502
    assert resp.json()["success"] is False


def test_cli_minimal_env_excludes_secrets() -> None:
    with patch.dict(
        os.environ,
        {
            "PATH": "C:\\Windows\\System32",
            "LOCAL_APP_TOKEN": "super-secret-token",
            "GEMINI_API_KEY": "should-never-exist",
            "CUSTOM_SECRET": "hidden",
        },
        clear=True,
    ):
        env = _build_minimal_subprocess_env()
    assert env == {"PATH": "C:\\Windows\\System32"}
    assert "LOCAL_APP_TOKEN" not in env
    assert "GEMINI_API_KEY" not in env
    assert "CUSTOM_SECRET" not in env


def test_cli_bounded_stdout_rejects_oversized_output_with_502() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=0)
    app = create_app(settings=settings)
    oversized_stdout = b"{" + (b"a" * (_MAX_STREAM_BYTES + 1024))
    proc = _mock_process(0, oversized_stdout)

    with (
        patch("shutil.which", return_value="C:\\bin\\agy.exe"),
        patch("asyncio.create_subprocess_exec", new=AsyncMock(return_value=proc)),
        TestClient(app) as tc,
    ):
        resp = tc.post(
            "/ask",
            json={"question": "Which room?", "language": "en", "context": {}},
        )

    assert resp.status_code == 502
    assert "maximum allowed size" in resp.json()["detail"].lower()


def test_cli_prompt_size_cap_returns_413_before_exec() -> None:
    settings = Settings(AI_PROVIDER="antigravity_cli", AI_MAX_RETRIES=0)
    provider = AntigravityCLIProvider(settings, TesseractOCRService(settings))
    schema_path = Path(__file__).resolve().parent.parent / "app" / "json_schemas" / "ask_output.json"

    with patch("asyncio.create_subprocess_exec", new=AsyncMock()) as exec_mock:
        with pytest.raises(ProviderError) as exc_info:
            asyncio.run(
                provider._invoke_cli_with_retries(
                    "x" * (_MAX_PROMPT_CHARS + 1),
                    schema_path,
                    ModelAskPayload,
                )
            )
    assert exc_info.value.status_code == 413
    exec_mock.assert_not_called()
