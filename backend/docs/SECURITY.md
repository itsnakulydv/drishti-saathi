# Security Architecture & Controls

This document summarizes the security controls implemented in the Drishti Saathi backend (`backend/app/`).

## 1. Fail-Closed LAN Binding, Local Access Token & Production OIDC Auth
- **Production Auth (`ENVIRONMENT=production`, `app/auth.py`)**: Fails closed at startup unless `AUTH_MODE="oidc_jwt"`, `OIDC_ISSUER`/`OIDC_AUDIENCE`/`OIDC_JWKS_URL` are non-empty, `AI_PROVIDER != "mock"`, and `docs_enabled` is `False`. `OIDCVerifier` validates Bearer JWTs (`iss`, `aud`, `exp`, `nbf`, optional `scope`/`scp`) and fails closed with `503` if `PyJWT` is not installed or `401` on invalid/expired tokens.
- **Loopback Default**: `HOST` defaults to `127.0.0.1`.
- **Fail-Closed Startup**: `Settings.validate_lan_binding` (`app/config.py`) raises a `ValueError` at startup if `HOST` is non-loopback (e.g., `0.0.0.0`) and `LOCAL_APP_TOKEN` is empty or whitespace.
- **Constant-Time UTF-8 Comparison**: `constant_time_token_equals` (`app/security.py`) encodes both the provided `X-App-Token` header and expected `LOCAL_APP_TOKEN` to UTF-8 bytes before calling `hmac.compare_digest`, supporting non-ASCII tokens without raising `TypeError` / HTTP 500.
- **OpenAPI Docs Gating**: `ENABLE_DOCS` defaults to `True` on loopback hosts and `False` on non-loopback hosts, disabling `/docs`, `/redoc`, and `/openapi.json` on LAN bindings unless explicitly enabled.

## 2. Pre-Auth & Pre-Parse ASGI Request Boundary
`RequestBoundaryMiddleware` (`app/main.py`) is a pure ASGI middleware registered inside `CORSMiddleware` (so `401` and `413` responses still receive CORS headers) and before FastAPI multipart/JSON parsing:
- **CORS Preflight & Health**: `OPTIONS` requests and `GET /health` bypass body/token checks at this layer.
- **Pre-Parse Authentication**: When `LOCAL_APP_TOKEN` is configured, requests to `/analyze` and `/ask` without a valid `X-App-Token` receive `401` before any multipart spooling or JSON parsing occurs, and failed attempts are counted against `auth_failure_limiter` (`10` failures/min per IP).
- **Pre-Parse Body Size Limits**:
  - `POST /analyze`: `MAX_IMAGE_SIZE_MB + 1 MB` (`11 MB` default, allowing `1 MB` for multipart boundaries and form fields).
  - `POST /ask`: `max(64 KB, MAX_CONTEXT_BYTES + 32 KB)`.
  - Enforced on both `Content-Length` and streamed `http.request` chunks so chunked or spoofed requests cannot exhaust memory or temp disk.

## 3. Rate Limiting & Anti-Spoofing
- **Direct Peer IP Only**: `get_client_host` and `get_scope_client_host` (`app/security.py`) use `client.host` directly and intentionally ignore `X-Forwarded-For` to prevent IP spoofing bypasses.
- **Bounded Memory LRU Limiter**: `SlidingWindowRateLimiter` uses a thread-safe `OrderedDict` with opportunistic expired-bucket pruning and a `max_tracked_keys=10_000` LRU eviction cap.
- **Dedicated Limiters**: Separate limiters protect inference endpoints (`RATE_LIMIT_PER_MINUTE`, default `20`), auth failures (`10/min`), and `GET /health` (`max(RATE_LIMIT_PER_MINUTE * 3, 60)`).

## 4. Image & Payload Validation
- **Decompression Bomb Protection**: `Image.MAX_IMAGE_PIXELS` is configured once at app startup (`create_app` / `lifespan`). `_decode_and_verify_image` (`app/validators.py`) verifies image headers, checks `img.size` dimensions and pixel count *before* `img.load()`, reuses a single `BytesIO` buffer, and runs in `asyncio.to_thread` gated by a loop-local `asyncio.Semaphore(4)`.
- **Strict `/ask` Context Allowlist**: `validate_ask_payload` rejects unknown keys in `context` with `422`, allowing only `description`, `extracted_text`, `important_details`, `action_summary`, `uncertainty`, and `history`, with per-field and per-item length caps.
- **Whitespace Rejection**: Required strings and list items in `AskRequest`, `AnalyzeResponse`, `AskResponse`, and internal model payloads reject whitespace-only values.

## 5. Subprocess Isolation & Secret Protection
- **Minimal Environment Allowlist**: `AntigravityCLIProvider._build_minimal_subprocess_env` (`app/providers/antigravity_cli_provider.py`) passes only an explicit allowlist of OS/runtime variables (`PATH`, `SYSTEMROOT`, `TEMP`, `USERPROFILE`, etc.) and explicitly excludes `LOCAL_APP_TOKEN` and any API keys.
- **Prompt Length & Stream Caps**: Prompts exceeding `28,000` chars fail before process launch (`413`). `stdout` and `stderr` are read incrementally with a `1 MB` cap per stream.
- **Process-Tree Cleanup**: On `asyncio.TimeoutError` or `asyncio.CancelledError`, `_terminate_process_tree` runs `taskkill /F /T /PID` (no shell, `3s` timeout) on Windows before exiting the isolated `TemporaryDirectory`.
- **Sanitized Error Responses**: `RequestValidationError` returns only `loc` and `msg` (never echoing raw input). Unexpected `500` errors log a stack trace with a 12-char correlation ID and return only the reference ID.
