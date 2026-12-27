# Drishti Saathi — Backend & AI Intelligence

> *"See less. Understand more. Live independently."*

FastAPI backend for **Drishti Saathi**, an AI-powered visual accessibility assistant for blind and low-vision users supporting the **2026 Ethnologue Top 10** global languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`) with native-script spoken TTS responses.

---

## Architecture Overview

- **Stateless REST API**: `GET /health` (liveness + configured provider status; does not invoke live `agy` or verify external auth/quota), `GET /languages`, `POST /analyze`, `POST /ask`.
- **Provider Abstraction**:
  - `AI_PROVIDER=mock` (`MockProvider`): Explicit offline development and automated test mode (`model: null` in `/health`, `[MOCK MODE]` labelled responses, natural Devanagari Hindi for `hi`). **Verified** on this workspace.
  - `AI_PROVIDER=antigravity_cli` (`AntigravityCLIProvider`): Invokes **Gemini Hydrogen (`gemini-4-hydrogen`)** via the Antigravity CLI (`agy`) using your existing Antigravity account. **No separate Gemini API key is used.** Live execution is **blocked on this host** because neither `agy` nor `tesseract` is installed here; behavior is unit-tested with mocked subprocess/OCR calls.
  - **No silent fallback**: Failures in `antigravity_cli` mode return explicit HTTP `502`/`503`/`504` errors rather than silently switching to mock mode or another model.
- **Image Processing Path**:
  - **Path B (`IMAGE_PROCESSING_MODE=ocr_then_hydrogen`)**: Validates images with Pillow (bounded decode concurrency, decompression bomb limits, EXIF transpose), extracts English/Hindi text via local Tesseract OCR (`15s` default timeout), and sends extracted text (wrapped in nonce-tagged untrusted data delimiters) to Hydrogen. If OCR finds no readable text, the backend returns a valid schema response with `uncertainty` directly without calling Hydrogen.

---

## Prerequisites & Setup (Windows)

### 1. Python Virtual Environment & Reproducible Dependencies

Requires **Python 3.12+** (verified on Python `3.12.10`).

```powershell
cd n:\Hackathons\drishti-saathi\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --require-hashes -r requirements.txt
pip check
```

To update the hashed lockfile after editing `requirements.in`:

```powershell
pip install pip-tools
pip-compile --generate-hashes requirements.in -o requirements.txt
```

### 2. Environment Configuration

```powershell
Copy-Item .env.example .env
```

- **For offline development / frontend integration testing**: keep `AI_PROVIDER=mock`.
- **For live Gemini Hydrogen inference**: set `AI_PROVIDER=antigravity_cli` after installing and authenticating `agy` and Tesseract OCR below.

### 3. Antigravity CLI (`agy`) Setup (Required for Live Mode)

1. Install the Antigravity CLI (`agy`) and ensure `agy` is available on your `PATH` (or set `AGY_CLI_PATH` in `.env`).
2. Authenticate interactively using your existing Antigravity account (`agy`).
3. Verify non-interactive execution with `gemini-4-hydrogen`:
   ```powershell
   agy -p "Reply with JSON: {\"ok\": true}" --model gemini-4-hydrogen --output-format json
   ```

### 4. Tesseract OCR Setup (Required for Path B Image Analysis)

Install Tesseract OCR with **English (`eng`)** and **Hindi (`hin`)** language packs:

```powershell
winget install UB-Mannheim.TesseractOCR
tesseract --version
tesseract --list-langs
```

If `tesseract.exe` is not on `PATH`, set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `.env`.

---

## Running the Server

```powershell
cd n:\Hackathons\drishti-saathi\backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

### Local & LAN Mobile Testing Access Control

- By default, the server binds to `127.0.0.1:8000` (loopback only) with OpenAPI `/docs` enabled.
- Binding to a non-loopback host (`HOST=0.0.0.0`) **fails closed at startup** unless `LOCAL_APP_TOKEN` is set. OpenAPI `/docs`, `/redoc`, and `/openapi.json` are automatically disabled on non-loopback hosts unless `ENABLE_DOCS=true`.
- Clients send `LOCAL_APP_TOKEN` via `X-App-Token` (UTF-8 constant-time comparison). `RequestBoundaryMiddleware` enforces auth and body size limits (`11 MB` on `/analyze` for `10 MB` image + `1 MB` multipart overhead; `64 KB` floor on `/ask`) before FastAPI multipart/JSON parsing.

---

## Running Automated Tests

```powershell
cd n:\Hackathons\drishti-saathi\backend
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\pip.exe check
```

All automated tests run offline using `MockProvider` and mocked subprocess/OCR calls (zero live Hydrogen quota consumed).

---

## Additional Documentation

- [Security Architecture & Controls](docs/SECURITY.md)
- [Privacy & Data Flow](docs/PRIVACY_AND_DATA_FLOW.md)
- [AI Provider & OCR Status](docs/AI_PROVIDER_STATUS.md)
- [Multilingual Support (Top 10 Global Languages)](docs/MULTILINGUAL_SUPPORT.md)
- [Demo Runbook](docs/DEMO_RUNBOOK.md)
