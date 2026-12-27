"""Tests for Phase H production OIDC auth configuration and RS256 JWT verification."""

from __future__ import annotations

import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth import AuthPrincipal, OIDCVerifier
from app.config import Settings
from app.main import create_app
from tests.conftest import make_image_bytes


def _generate_rsa_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return private_key, private_key.public_key()


def test_production_settings_fail_closed_without_oidc_and_non_mock() -> None:
    # Rejects dev_local_token in production
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            AUTH_MODE="dev_local_token",
            AI_PROVIDER="antigravity_cli",
            OIDC_ISSUER="https://issuer.example.com",
            OIDC_AUDIENCE="drishti-api",
            OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
        )

    # Rejects mock AI provider in production
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            AUTH_MODE="oidc_jwt",
            AI_PROVIDER="mock",
            OIDC_ISSUER="https://issuer.example.com",
            OIDC_AUDIENCE="drishti-api",
            OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
        )

    # Rejects missing OIDC URLs in production
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            AUTH_MODE="oidc_jwt",
            AI_PROVIDER="antigravity_cli",
            OIDC_ISSUER="https://issuer.example.com",
            OIDC_AUDIENCE="drishti-api",
            OIDC_JWKS_URL="",
        )

    # Rejects ENABLE_DOCS=True in production
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            AUTH_MODE="oidc_jwt",
            AI_PROVIDER="antigravity_cli",
            OIDC_ISSUER="https://issuer.example.com",
            OIDC_AUDIENCE="drishti-api",
            OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
            ENABLE_DOCS=True,
        )

    # Valid production configuration succeeds and disables docs
    prod = Settings(
        ENVIRONMENT="production",
        AUTH_MODE="oidc_jwt",
        AI_PROVIDER="antigravity_cli",
        HOST="0.0.0.0",
        OIDC_ISSUER="https://issuer.example.com",
        OIDC_AUDIENCE="drishti-api",
        OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
    )
    assert prod.docs_enabled is False


def test_oidc_jwt_mode_rejects_missing_or_malformed_bearer_token_with_401() -> None:
    settings = Settings(
        ENVIRONMENT="development",
        AUTH_MODE="oidc_jwt",
        AI_PROVIDER="mock",
        OIDC_ISSUER="https://issuer.example.com",
        OIDC_AUDIENCE="drishti-api",
        OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
    )
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        r_missing = tc.post("/ask", json={"question": "Which room?", "language": "en", "context": {}})
        assert r_missing.status_code == 401
        assert r_missing.json()["success"] is False

        r_basic = tc.post(
            "/ask",
            headers={"Authorization": "Basic dXNlcjpwYXNz"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r_basic.status_code == 401

        r_empty_bearer = tc.post(
            "/ask",
            headers={"Authorization": "Bearer   "},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r_empty_bearer.status_code == 401


def test_oidc_jwt_mode_fails_closed_503_when_pyjwt_not_installed_and_allows_verified_principal() -> None:
    settings = Settings(
        ENVIRONMENT="development",
        AUTH_MODE="oidc_jwt",
        AI_PROVIDER="mock",
        OIDC_ISSUER="https://issuer.example.com",
        OIDC_AUDIENCE="drishti-api",
        OIDC_JWKS_URL="https://issuer.example.com/.well-known/jwks.json",
    )
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        with patch("app.auth.pyjwt", None), patch("app.auth.PyJWKClient", None):
            r_503 = tc.post(
                "/ask",
                headers={"Authorization": "Bearer header.payload.signature"},
                json={"question": "Which room?", "language": "en", "context": {}},
            )
            assert r_503.status_code == 503
            assert r_503.json()["success"] is False

        principal = AuthPrincipal(
            subject="user-123",
            issuer="https://issuer.example.com",
            audience="drishti-api",
            scopes=("analyze:read",),
        )
        with patch.object(OIDCVerifier, "verify_token", return_value=principal):
            r_ok = tc.post(
                "/ask",
                headers={"Authorization": "Bearer valid.jwt.token"},
                json={"question": "Which room?", "language": "en", "context": {}},
            )
            assert r_ok.status_code == 200
            assert r_ok.json()["success"] is True


def test_oidc_real_rs256_jwt_verification_and_claims_enforcement() -> None:
    private_key, public_key = _generate_rsa_keypair()
    other_private_key, _ = _generate_rsa_keypair()

    issuer = "https://issuer.example.com"
    audience = "drishti-api"
    now = int(time.time())

    settings = Settings(
        ENVIRONMENT="development",
        AUTH_MODE="oidc_jwt",
        AI_PROVIDER="mock",
        OIDC_ISSUER=issuer,
        OIDC_AUDIENCE=audience,
        OIDC_JWKS_URL=f"{issuer}/.well-known/jwks.json",
        OIDC_REQUIRED_SCOPE="vision:use",
    )
    app = create_app(settings=settings)

    def make_token(
        *,
        key=private_key,
        iss: str = issuer,
        aud: str = audience,
        exp_offset: int = 300,
        nbf_offset: int = -10,
        scope: str = "openid vision:use",
    ) -> str:
        claims = {
            "sub": "user-rs256-1",
            "iss": iss,
            "aud": aud,
            "iat": now,
            "nbf": now + nbf_offset,
            "exp": now + exp_offset,
            "scope": scope,
        }
        return jwt.encode(claims, key, algorithm="RS256", headers={"kid": "test-kid"})

    signing_key = SimpleNamespace(key=public_key)
    img_bytes = make_image_bytes("PNG")

    with (
        patch("app.auth.PyJWKClient.get_signing_key_from_jwt", return_value=signing_key),
        TestClient(app) as tc,
    ):
        valid_token = make_token()
        r_ask_ok = tc.post(
            "/ask",
            headers={"Authorization": f"Bearer {valid_token}"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r_ask_ok.status_code == 200
        assert r_ask_ok.json()["success"] is True

        r_analyze_ok = tc.post(
            "/analyze",
            headers={"Authorization": f"Bearer {valid_token}"},
            files={"image": ("notice.png", img_bytes, "image/png")},
            data={"language": "en"},
        )
        assert r_analyze_ok.status_code == 200
        assert r_analyze_ok.json()["success"] is True

        # Invalid signature -> 401
        bad_sig = make_token(key=other_private_key)
        assert (
            tc.post(
                "/ask",
                headers={"Authorization": f"Bearer {bad_sig}"},
                json={"question": "Which room?", "language": "en", "context": {}},
            ).status_code
            == 401
        )

        # Expired token -> 401
        expired = make_token(exp_offset=-60, nbf_offset=-120)
        assert (
            tc.post(
                "/ask",
                headers={"Authorization": f"Bearer {expired}"},
                json={"question": "Which room?", "language": "en", "context": {}},
            ).status_code
            == 401
        )

        # Wrong issuer -> 401
        wrong_iss = make_token(iss="https://evil-issuer.example.com")
        assert (
            tc.post(
                "/ask",
                headers={"Authorization": f"Bearer {wrong_iss}"},
                json={"question": "Which room?", "language": "en", "context": {}},
            ).status_code
            == 401
        )

        # Wrong audience -> 401
        wrong_aud = make_token(aud="other-api")
        assert (
            tc.post(
                "/ask",
                headers={"Authorization": f"Bearer {wrong_aud}"},
                json={"question": "Which room?", "language": "en", "context": {}},
            ).status_code
            == 401
        )

        # Insufficient scope -> 403
        no_scope = make_token(scope="openid profile")
        assert (
            tc.post(
                "/ask",
                headers={"Authorization": f"Bearer {no_scope}"},
                json={"question": "Which room?", "language": "en", "context": {}},
            ).status_code
            == 403
        )


def test_dev_local_token_mode_preserved() -> None:
    settings = Settings(
        ENVIRONMENT="development",
        AUTH_MODE="dev_local_token",
        AI_PROVIDER="mock",
        LOCAL_APP_TOKEN="dev-secret-token",
    )
    app = create_app(settings=settings)
    with TestClient(app) as tc:
        assert (
            tc.post("/ask", json={"question": "Which room?", "language": "en", "context": {}}).status_code
            == 401
        )
        r_ok = tc.post(
            "/ask",
            headers={"X-App-Token": "dev-secret-token"},
            json={"question": "Which room?", "language": "en", "context": {}},
        )
        assert r_ok.status_code == 200
