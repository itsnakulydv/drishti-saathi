# drishti-saathi

AI-powered visual accessibility assistant for blind and low-vision people.

> *"See less. Understand more. Live independently."*

---

## Overview

**Drishti Saathi** is built around **Visual-to-Action Intelligence**: helping blind and low-vision users extract critical real-world details (room numbers, department names, timings, dates, prices, warnings) from notices, documents, and labels, and ask contextual follow-up questions in their preferred language.

This repository contains both:
- **`frontend/`** — Mobile application built with **React Native, Expo (SDK 58), TypeScript, and Expo Router**
- **`backend/`** — Stateless **Python + FastAPI** backend
- **`docs/`** — Shared frontend API integration and testing documentation

---

## Repository Structure

```text
drishti-saathi/
├── .github/workflows/backend-ci.yml   # Windows CI (mock mode, 96 tests, pip check)
├── .gitignore
├── README.md
├── scripts/
│   └── dev.ps1                        # Unified Windows PowerShell 5.1 dev launcher (loopback & -Lan)
├── frontend/                          # React Native + Expo + TypeScript mobile app
│   ├── app/                           # Expo Router screens (Home, Scan, Results, Ask, Settings)
│   ├── src/
│   │   ├── components/                # High-contrast, accessible UI components
│   │   ├── context/                   # App settings & scan history state
│   │   ├── i18n/                      # English & Hindi dictionaries
│   │   ├── services/                  # API client, Demo mode, Speech TTS, Voice input adapter, Storage
│   │   ├── theme/                     # High-contrast dark/light tokens & text scaling
│   │   ├── types/                     # Shared TypeScript API & domain models
│   │   └── utils/                     # Config loader & detail categorization
│   ├── __tests__/                     # Jest unit tests (14/14 passing)
│   ├── assets/                        # App icons & splash assets
│   ├── .env.example
│   ├── app.json
│   └── package.json
├── docs/
│   ├── API_INTEGRATION.md             # Frontend API contract & Expo Go networking guide
│   └── TESTING.md                     # Automated & TalkBack/VoiceOver testing guide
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
    ├── tests/                         # 96 automated security, regression, OCR, and language tests
    ├── .env.example
    ├── requirements.in
    ├── requirements.txt               # Hash-verified lockfile (pip-tools)
    ├── README.md
    └── API_DOCS.md
```

---

## Frontend Mobile App (`frontend/`)

### Key Features
- **Accessible Home Screen:** Large Scan button, English/Hindi language toggle, backend health badge, Voice/Ask shortcut, and persistent Recent Scans (last 10 saved locally via AsyncStorage).
- **Camera & Gallery Capture:** Permission handling with Settings shortcut, live camera preview (flash/flip controls), gallery picker, image preview with Retake & Analyze, and cancellable loading state.
- **AI Results Screen:** Action summary, uncertainty warnings, categorized important details (dates, room numbers, prices, locations, instructions, phone numbers), visual description, and selectable extracted text.
- **Voice Accessibility:** Automatic Hindi (`hi-IN`) and English (`en-IN`) speech output via `expo-speech` with Replay, Pause/Resume, and Stop controls. Follow-up voice input uses an Expo Go-compatible adapter (Web Speech API on web + accessible keyboard dictation guidance on native).
- **Conversational Follow-up:** Contextual Q&A grounded in the active scan with quick suggestion chips, inline uncertainty warnings, and per-answer Read Aloud buttons.
- **High-Contrast & Low-Vision Design:** High-contrast dark theme by default with light toggle, adjustable text scale (1.0x / 1.2x / 1.4x), large touch targets, haptic feedback, TalkBack/VoiceOver labels, and icons/text alongside color.
- **Explicit Demo Mode:** Clearly labelled **DEMO MODE — Sample Data** fallback when the backend is unavailable or enabled in Settings. Never disguised as live AI output.
- **Safety Boundaries:** No API keys stored in frontend code; does not perform obstacle detection, face recognition, or navigation; never claims an environment is safe based on an image.

### Unified Quick Start (Windows PowerShell 5.1)

Launch both the backend (`AI_PROVIDER=mock`) and Expo frontend together without modifying tracked files:

```powershell
# Loopback (localhost:8000 + Expo)
.\scripts\dev.ps1

# LAN mode for physical phone testing (auto-detects private IPv4, prompts securely for LOCAL_APP_TOKEN, and configures exact Expo Web LAN CORS)
.\scripts\dev.ps1 -Lan
```

In `-Lan` mode, `scripts\dev.ps1` prompts via `Read-Host -AsSecureString` for a strong `LOCAL_APP_TOKEN` (64-char hex or >=32 bytes), passes it only to the backend child process, clears it from the launcher before starting Expo, and instructs you to enter the same token in **Settings → Local Backend Access Token** (visible in `__DEV__` builds only).

### Frontend Quick Start

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
# Edit EXPO_PUBLIC_API_BASE_URL (use your PC LAN IP for Expo Go on a physical phone)
npx.cmd expo start
```

Run checks and unit tests:

```powershell
cd frontend
npm.cmd run typecheck
npm.cmd test
```

See [docs/API_INTEGRATION.md](docs/API_INTEGRATION.md) and [docs/TESTING.md](docs/TESTING.md) for full frontend integration, `X-App-Token` Settings setup, and accessibility testing instructions.

---

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | `GET` | Service status and configured AI provider (`mock` or `antigravity_cli`) without consuming quota |
| `/languages` | `GET` | Lists the 10 supported languages with locale, script, `ltr`/`rtl` direction, `tts_locale`, and live `ocr_available` status |
| `/ai/provider/test` | `POST` | Validates a user-supplied BYOK API key (`X-AI-Provider-Key`) and model without storing the key |
| `/analyze` | `POST` | Multipart image upload (`JPEG`/`PNG`/`WEBP`, max 10 MB, max 4096px) + `language` -> structured summary & `spoken_response` |
| `/ask` | `POST` | Stateless contextual follow-up Q&A using client-supplied `context` |

See [backend/API_DOCS.md](backend/API_DOCS.md) for full request/response examples, and [docs/BYOK_USER_GUIDE.md](docs/BYOK_USER_GUIDE.md) / [docs/BYOK_SECURITY_ARCHITECTURE.md](docs/BYOK_SECURITY_ARCHITECTURE.md) / [docs/BYOK_PROVIDER_INTEGRATION.md](docs/BYOK_PROVIDER_INTEGRATION.md) for Bring Your Own Key (Google Gemini) details.

---

## Supported Languages (Backend API vs. Frontend UI)

- **Backend API (2026 Ethnologue Top 10)**: `en` (English), `zh` (Mandarin Chinese Simplified), `hi` (Hindi Devanagari), `es` (Spanish `es-419`), `ar` (Standard Arabic, RTL), `fr` (French), `bn` (Bengali), `pt` (Portuguese `pt-BR`), `id` (Indonesian), `ur` (Urdu, RTL).
- **Frontend Mobile UI**: Currently supports **English (`en`)** and **Hindi (`hi`)** UI localization and TTS (`en-IN` / `hi-IN`).

See [backend/docs/MULTILINGUAL_SUPPORT.md](backend/docs/MULTILINGUAL_SUPPORT.md) for script, font, RTL, and TTS details.

---

## Backend Quick Start (Windows PowerShell)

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

- **Verified (Backend)**: FastAPI REST API, ASGI pre-parse auth/body-size limits, Pillow image validation, 10-language registry, stateless `/ask`, explicit `MockProvider` across all 10 languages, and **96/96** automated tests.
- **Verified (Frontend)**: Expo SDK 58 + React Native 0.88 + TypeScript compilation (`tsc --noEmit` exit 0), **14/14** Jest unit tests, and full web Metro bundle export (944 modules).
- **Not Yet Verified on Host (Blocked without local binaries)**: Live Gemini Hydrogen inference via `agy` CLI and live multilingual OCR via Tesseract (`eng` + target language `.traineddata` packs) require installing and authenticating those tools locally. See [backend/docs/AI_PROVIDER_STATUS.md](backend/docs/AI_PROVIDER_STATUS.md).
- **Privacy & Deployment**: Mock/demo modes are for development/testing only. Personal Antigravity CLI accounts must not be exposed as an unrestricted public multi-user backend.
