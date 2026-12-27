"""Authentication helpers for dev_local_token and production OIDC Bearer JWT modes."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException, status

from app.config import Settings

try:
    import jwt as pyjwt
    from jwt import PyJWKClient
except ImportError:  # pragma: no cover - optional production dependency
    pyjwt = None  # type: ignore[assignment]
    PyJWKClient = None  # type: ignore[assignment,misc]


@dataclass(frozen=True)
class AuthPrincipal:
    """Verified OIDC caller identity."""

    subject: str
    issuer: str
    audience: str | list[str]
    scopes: tuple[str, ...]


def extract_bearer_token(authorization_header: str) -> str:
    """Extract a Bearer token from an Authorization header or raise HTTP 401."""
    if not authorization_header:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
        )
    scheme, _, token = authorization_header.strip().partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header; expected 'Bearer <token>'.",
        )
    return token.strip()


def _extract_scopes(claims: dict[str, Any]) -> tuple[str, ...]:
    """Normalize OIDC 'scope' (space-delimited) or 'scp' (list/str) claims."""
    raw_scope = claims.get("scope")
    if isinstance(raw_scope, str):
        return tuple(s for s in raw_scope.split() if s)
    raw_scp = claims.get("scp")
    if isinstance(raw_scp, list):
        return tuple(str(s) for s in raw_scp if isinstance(s, str) and s)
    if isinstance(raw_scp, str):
        return tuple(s for s in raw_scp.split() if s)
    return ()


class OIDCVerifier:
    """Fail-closed OIDC Bearer JWT verifier using JWKS."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._jwks_client: Any = None

    def _get_jwks_client(self) -> Any:
        if PyJWKClient is None or pyjwt is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="OIDC JWT verification is unavailable because PyJWT is not installed.",
            )
        jwks_url = self._settings.OIDC_JWKS_URL.strip()
        if (
            not jwks_url
            or not self._settings.OIDC_ISSUER.strip()
            or not self._settings.OIDC_AUDIENCE.strip()
        ):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="OIDC JWT authentication is not fully configured.",
            )
        if self._jwks_client is None:
            self._jwks_client = PyJWKClient(jwks_url)
        return self._jwks_client

    def verify_token(self, token: str) -> AuthPrincipal:
        """Verify JWT signature, iss, aud, exp, nbf, and optional required scope."""
        jwks_client = self._get_jwks_client()
        assert pyjwt is not None

        try:
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            claims: dict[str, Any] = pyjwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256", "ES256"],
                issuer=self._settings.OIDC_ISSUER.strip(),
                audience=self._settings.OIDC_AUDIENCE.strip(),
                options={"require": ["exp", "nbf", "iss", "aud"]},
            )
        except pyjwt.PyJWTError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Bearer token.",
            ) from exc
        except OSError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach OIDC JWKS endpoint.",
            ) from exc

        scopes = _extract_scopes(claims)
        required_scope = self._settings.OIDC_REQUIRED_SCOPE.strip()
        if required_scope and required_scope not in scopes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient token scope.",
            )

        return AuthPrincipal(
            subject=str(claims.get("sub", "")),
            issuer=str(claims.get("iss", "")),
            audience=claims.get("aud", ""),
            scopes=scopes,
        )
