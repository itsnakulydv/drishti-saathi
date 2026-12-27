# Production Authentication Architecture (Phase H)

## 1. Modes (`AUTH_MODE` in `backend/app/config.py`)
- **`AUTH_MODE=dev_local_token`** (Development / LAN testing): Uses `X-App-Token` (`LOCAL_APP_TOKEN`) with constant-time UTF-8 `hmac.compare_digest` in `RequestBoundaryMiddleware`.
- **`AUTH_MODE=oidc_jwt`** (Production): Uses `Authorization: Bearer <jwt>` verified by `OIDCVerifier` (`backend/app/auth.py`).

## 2. Fail-Closed Production Invariants
When `ENVIRONMENT="production"` in `backend/app/config.py`, startup **fails closed** unless:
1. `AUTH_MODE == "oidc_jwt"` (rejects `dev_local_token`).
2. `OIDC_ISSUER`, `OIDC_AUDIENCE`, and `OIDC_JWKS_URL` are all non-empty.
3. `AI_PROVIDER != "mock"` (rejects mock mode in production).
4. `ENABLE_DOCS` is not `True` (`docs_enabled` is always `False` in production).

## 3. Token Verification (`backend/app/auth.py`)
- `extract_bearer_token()` parses `Authorization: Bearer <token>` and raises HTTP `401` on missing/malformed headers.
- `OIDCVerifier.verify_token()` validates `iss`, `aud`, `exp`, `nbf`, and optional `OIDC_REQUIRED_SCOPE` (`scope`/`scp` claims). `PyJWT` (`2.15.1`) + `cryptography` (`51.0.1`) are installed in `backend/.venv` and verified with ephemeral `RS256` RSA keys (`200`, `401`, `403` scope mismatch, `503` missing PyJWT) in `backend/tests/test_production_auth.py`; live IdP integration remains `NOT TESTED`.
- Fails closed with HTTP `503` if `PyJWT` is not installed or OIDC is unconfigured, and HTTP `401` on invalid or expired tokens.
- Frontend `api.ts` supports optional `options.bearerToken` (`Authorization: Bearer <token>`) alongside `localBackendAuth.ts` (`X-App-Token`).
