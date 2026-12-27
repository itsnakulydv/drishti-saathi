# drishti-saathi

AI-powered visual accessibility assistant for blind and low-vision people.

> *"See less. Understand more. Live independently."*

---

## Overview

**Drishti Saathi** is built around **Visual-to-Action Intelligence**: helping blind and low-vision users extract critical real-world details (room numbers, department names, timings, dates, prices, warnings) from notices, documents, and labels, and ask contextual follow-up questions in their preferred language.

This repository currently contains the **stateless Python + FastAPI backend** (`backend/`).

---

## Backend Structure

```text
drishti-saathi/
├── .github/workflows/backend-ci.yml   # Windows CI (mock mode, 81 tests, pip check)
├── .gitignore
├── README.md
└── backend/
    ├── app/
    │   ├── main.py                    # FastAPI app, ASGI RequestBoundaryMiddleware, CORS, routes
    │   ├── config.py                  # Environment settings & fail-closed non-loopback checks
    │   ├── languages.py               # Central 2026 Ethnologue Top-10 language registry
    │   ├── schemas.py                 # Strict Pydantic v2 request/response schemas
    │   ├── security.py                # X-App-Token & LRU sliding-window rate limiters
    │   ├── validators.py              # Thread-offloaded Pillow validation & /ask context allowlist
    │   ├── prompts.py                 # Bilingual/multilingual accessibility prompts & injection defenses
    │   ├── json_schemas/              # Strict JSON schemas for structured provider output
    │   ├── services/
    │   │   ├── accessibility.py       # Orchestrates validation -> provider -> response mapping
    │   │   └── ocr.py                 # Tesseract OCR service (EXIF transpose, timeout, lang checks)
    │   └── providers/
    │       ├── base.py                # VisionProvider abstraction & typed errors
    │       ├── antigravity_cli_provider.py  # Gemini Hydrogen via agy CLI (Path B: OCR + text)
    │       └── mock_provider.py       # Explicit mock provider for development & tests
    ├── docs/                          # Security, Privacy, AI Provider Status, Multilingual, Demo docs
    ├── tests/                         # 81 automated security, regression, OCR, and language tests
    ├── .env.example
    ├── requirements.in
    ├── requirements.txt               # Hash-verified lockfile (pip-tools)
    ├── README.md
    └── API_DOCS.md
```

---

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | `GET` | Service status and configured AI provider (`mock` or `antigravity_cli`) without consuming quota |
| `/languages` | `GET` | Lists the 10 supported languages with locale, script, `ltr`/`rtl` direction, `tts_locale`, and live `ocr_available` status |
| `/analyze` | `POST` | Multipart image upload (`JPEG`/`PNG`/`WEBP`, max 10 MB, max 4096px) + `language` -> structured summary & `spoken_response` |
| `/ask` | `POST` | Stateless contextual follow-up Q&A using client-supplied `context` |

See [backend/API_DOCS.md](backend/API_DOCS.md) for full request/response examples.

---

## Supported Languages (2026 Ethnologue Top 10)

`en` (English), `zh` (Mandarin Chinese Simplified), `hi` (Hindi Devanagari), `es` (Spanish `es-419`), `ar` (Standard Arabic, RTL), `fr` (French), `bn` (Bengali), `pt` (Portuguese `pt-BR`), `id` (Indonesian), `ur` (Urdu, RTL).

See [backend/docs/MULTILINGUAL_SUPPORT.md](backend/docs/MULTILINGUAL_SUPPORT.md) for script, font, RTL, and TTS details.

---

## Quick Start (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --require-hashes -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

Run the offline test suite:

```powershell
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\pip.exe check
```

---

## Verified Capabilities vs. Current Limitations

- **Verified**: FastAPI REST API, ASGI pre-parse auth/body-size limits, Pillow image validation, 10-language registry, stateless `/ask`, explicit `MockProvider` across all 10 languages, and **81/81** automated tests.
- **Not Yet Verified on Host (Blocked without local binaries)**: Live Gemini Hydrogen inference via `agy` CLI and live multilingual OCR via Tesseract (`eng` + target language `.traineddata` packs) require installing and authenticating those tools locally. See [backend/docs/AI_PROVIDER_STATUS.md](backend/docs/AI_PROVIDER_STATUS.md).
- **Privacy & Deployment**: Mock mode is for development/testing only. Personal Antigravity CLI accounts must not be exposed as an unrestricted public multi-user backend.
