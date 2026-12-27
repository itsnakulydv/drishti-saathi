# AI Provider & OCR Status

This document records the **honest, verified** runtime status of the AI and OCR integrations on this workspace.

## 1. Provider Modes
- **`AI_PROVIDER=mock` (`MockProvider`) — VERIFIED**:
  - Offline deterministic mode with `model: null` in `GET /health`.
  - Returns schema-valid native-script responses across all 10 supported languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`), with clean TTS-ready `spoken_response` (no `[MOCK MODE]` prefix) and `[MOCK MODE]` / simulated-mode notices in `description`/`uncertainty`.
  - Verified by automated `pytest` suite and live `uvicorn` smoke tests.
- **`GET /health` Semantics**:
  - `/health` is a lightweight liveness and configured-provider check. In `antigravity_cli` mode, `"status": "ok"` only means `agy` and Tesseract (`eng+hin`) are present locally—it does **not** verify `agy` login, quota, or live model availability.
- **`AI_PROVIDER=antigravity_cli` (`AntigravityCLIProvider`) — UNIT-TESTED (LIVE EXECUTION BLOCKED ON HOST)**:
  - Targets `gemini-4-hydrogen` via `agy` CLI (`IMAGE_PROCESSING_MODE=ocr_then_hydrogen`).
  - **No `GEMINI_API_KEY` or `GOOGLE_API_KEY` is used or supported.**
  - **No silent fallback**: If `agy` or `tesseract` is missing, unauthenticated, or times out, the backend returns HTTP `503` / `504` / `502` rather than falling back to `MockProvider`.
  - **Host Check**: Neither `agy` nor `tesseract` is installed or available on `PATH` on this host machine. Live end-to-end `agy` + `tesseract` execution has **not** been run here; all `AntigravityCLIProvider` and `TesseractOCRService` behaviors are verified via unit tests with mocked subprocesses and mocked `pytesseract`.

## 2. OCR (`TesseractOCRService`)
- Configured for `OCR_LANGUAGES=eng+hin` with `15s` default timeout (`OCR_TIMEOUT_SECONDS`).
- `is_available()` checks both the `tesseract` binary (`shutil.which`) and that all configured language packs (`eng`, `hin`) are present via `pytesseract.get_languages()`.
- If `tesseract` or the `hin` language pack is missing, `GET /health` in `antigravity_cli` mode reports `"status": "degraded"` and `/analyze` returns `503`.
- If OCR extracts no readable text, `/analyze` returns a valid schema response with `extracted_text: ""`, honest `uncertainty` notes, and Devanagari Hindi guidance (when `language="hi"`) without invoking Hydrogen.
