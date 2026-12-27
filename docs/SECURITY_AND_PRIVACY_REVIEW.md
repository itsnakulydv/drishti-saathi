# Security & Privacy Review (Phase 2 Audit)

## 1. Dependency Audit Results
- **Backend (`backend/.venv/Scripts/pip.exe check`)**: **PASSED** (`No broken requirements found`); dependencies are hash-locked in `backend/requirements.txt`.
- **Frontend (`frontend/ npm.cmd audit --omit=dev`)**: Reported **3 moderate severity vulnerabilities** in transitive `minimatch` (`7.0.0 - 11.0.7`) via `@expo/fingerprint` → `expo` (**0 high/critical**). Remediation requires an upstream Expo SDK update (`npm audit fix --force` would perform a breaking downgrade to `expo@52.0.49`).

## 2. Backend Security & Privacy Controls (Inspected)
- **Production Auth Architecture (`backend/app/auth.py`, `backend/app/config.py`)**: `ENVIRONMENT="production"` fails closed unless `AUTH_MODE="oidc_jwt"`, `OIDC_ISSUER`/`OIDC_AUDIENCE`/`OIDC_JWKS_URL` are non-empty, `AI_PROVIDER != "mock"`, and `docs_enabled` is `False`. `PyJWT[crypto]` (`2.15.1` + `cryptography 51.0.1`) is installed and `RS256` signature/claims/`scope` verification is unit-tested in `test_production_auth.py` (fails closed with `503` if `PyJWT` is absent, `401` on invalid/expired/wrong-`iss`/wrong-`aud` tokens, `403` on insufficient `scope`; live IdP `NOT TESTED`).
- **Fail-Closed LAN Binding (`backend/app/config.py`)**: Non-loopback `HOST` (e.g. `0.0.0.0`) fails startup unless `LOCAL_APP_TOKEN` is set; `ENABLE_DOCS` defaults to `False` on non-loopback.
- **Pre-Parse ASGI Boundary (`backend/app/main.py`)**: `RequestBoundaryMiddleware` runs inside `CORSMiddleware` (preserving CORS headers on `401`/`413`) and before FastAPI multipart/JSON parsing, enforcing `X-App-Token` and `Content-Length` + streamed byte limits (`MAX_IMAGE_SIZE_MB + 1 MB` on `/analyze`, `64 KB` floor on `/ask`).
- **Token & Rate Limiting (`backend/app/security.py`)**: UTF-8 `hmac.compare_digest` (no non-ASCII 500s), `OrderedDict` LRU eviction (`max_tracked_keys=10_000`) + expired bucket pruning, separate auth-failure (`10/min`) and `/health` limiters, and `X-Forwarded-For` intentionally ignored.
- **Image & Context Validation (`backend/app/validators.py`)**: Thread-offloaded Pillow verification (`img.size` before `load()`, single `BytesIO`, loop-local `Semaphore(4)`), strict `/ask` context allowlist + `conversation_history` normalization.
- **Subprocess & Temp Handling (`backend/app/providers/antigravity_cli_provider.py`)**: `_build_minimal_subprocess_env()` excludes `LOCAL_APP_TOKEN` and non-allowlisted env vars; `image.data` is cleared (`b""`) in `finally` right after OCR; `TemporaryDirectory(prefix="ds_agy_")` is used only for CLI `cwd`; Windows `taskkill /F /T /PID` (no shell) runs on timeout/cancel; `1 MB` stream cap; `28,000`-char prompt cap; sanitized error responses.

## 3. Frontend Token & Privacy Controls (Inspected)
- **`frontend/src/services/localBackendAuth.ts`**: Uses `expo-secure-store` on iOS/Android and an in-memory session variable only on `web` (never `localStorage`, `AsyncStorage`, or `EXPO_PUBLIC_*`), with zero token logging.
- **Caveats**: Starlette `UploadFile` may spool uploads `> 1 MB` to OS temp during multipart parsing, and `agy` CLI itself may persist local session records under `~/.gemini/antigravity/`.
