# BYOK Security Architecture

## 1. Threat Model & Key Isolation
- **Zero Server Persistence**: User-supplied API keys are never written to `.env`, databases, disk, `os.environ`, or `app.state`.
- **Request-Scoped Instantiation (`backend/app/main.py`)**: `_resolve_request_service()` instantiates a fresh `GeminiBYOKProvider` per request from `X-AI-Provider-Key` and `X-AI-Model`, preventing any cross-user contamination under concurrent requests.
- **Official Header Only (`backend/app/providers/gemini_byok_provider.py`)**: Outbound REST calls to `https://generativelanguage.googleapis.com/v1beta` send the key strictly in the `x-goog-api-key` header (never `?key=` in URLs).
- **Redaction**: `GeminiBYOKProvider.__repr__()` redacts the key (`***REDACTED***`), and error responses never echo `X-AI-Provider-Key` or `api_key`.

## 2. Transport Security
- **`REQUIRE_HTTPS_FOR_BYOK_NON_LOOPBACK=True` (`backend/app/config.py`)**: Plain HTTP BYOK requests to non-loopback hosts are rejected with HTTP `403` (`HTTPS` required).
- **Header Validation**: `X-AI-Provider` must be `google_gemini` (`422` otherwise); `X-AI-Provider-Key` must be >= 10 characters with no whitespace/control characters (`401` without echoing); `X-AI-Model` must match `^[a-z0-9][a-z0-9._-]{0,63}$` (`422`).
- **CORS**: `CORSMiddleware` explicitly allows `X-AI-Provider`, `X-AI-Provider-Key`, and `X-AI-Model` without wildcard `*`.

## 3. Frontend Storage Isolation (`frontend/src/services/byokStorage.ts`)
- **Native**: `expo-secure-store` only (never `AsyncStorage` for keys).
- **Web**: Module memory variable only (never `localStorage`, `sessionStorage`, or URL params).
