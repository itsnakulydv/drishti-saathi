"""Application configuration loaded from environment variables."""

from __future__ import annotations

import re
from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_SAFE_MODEL_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")


class Settings(BaseSettings):
    """Runtime settings for the Drishti Saathi backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    service_name: str = "drishti-saathi-backend"
    version: str = "1.0.0"

    # Explicit provider selection only (no "auto" and no silent fallback).
    AI_PROVIDER: Literal["mock", "antigravity_cli"] = "mock"
    AGY_CLI_PATH: str = "agy"
    AGY_MODEL: str = "gemini-4-hydrogen"
    IMAGE_PROCESSING_MODE: Literal["ocr_then_hydrogen", "native_cli"] = "ocr_then_hydrogen"
    AI_TIMEOUT_SECONDS: int = Field(default=45, ge=5, le=300)
    AI_MAX_CONCURRENCY: int = Field(default=2, ge=1, le=16)
    AI_MAX_RETRIES: int = Field(default=1, ge=0, le=3)

    # Local OCR settings (Path B).
    TESSERACT_CMD: str = ""
    OCR_LANGUAGES: str = "eng+hin"
    OCR_TIMEOUT_SECONDS: int = Field(default=15, ge=1, le=120)

    # Network, access control, and rate limiting.
    ENVIRONMENT: Literal["development", "production"] = "development"
    AUTH_MODE: Literal["dev_local_token", "oidc_jwt"] = "dev_local_token"
    OIDC_ISSUER: str = ""
    OIDC_AUDIENCE: str = ""
    OIDC_JWKS_URL: str = ""
    OIDC_REQUIRED_SCOPE: str = ""
    REQUIRE_HTTPS_FOR_BYOK_NON_LOOPBACK: bool = True
    HOST: str = "127.0.0.1"
    PORT: int = Field(default=8000, ge=1, le=65535)
    LOCAL_APP_TOKEN: str = ""
    RATE_LIMIT_PER_MINUTE: int = Field(default=20, ge=1, le=1000)
    ENABLE_DOCS: bool | None = None

    # Explicit allowed origins (never "*"). Includes Vite/React (3000, 5173) and Expo Web (8081, 19006).
    CORS_ORIGINS: str = (
        "http://localhost:3000,http://localhost:5173,http://localhost:8081,http://localhost:19006,"
        "http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:8081,http://127.0.0.1:19006"
    )

    # Image and /ask validation limits.
    MAX_IMAGE_SIZE_MB: int = Field(default=10, ge=1, le=50)
    MAX_IMAGE_DIMENSION: int = Field(default=4096, ge=64, le=16384)
    MAX_IMAGE_PIXELS: int = Field(default=16_777_216, ge=4096, le=100_000_000)
    MAX_CONTEXT_BYTES: int = Field(default=32_768, ge=1024, le=262_144)
    MAX_HISTORY_TURNS: int = Field(default=10, ge=0, le=50)
    MAX_QUESTION_LENGTH: int = Field(default=500, ge=1, le=2000)
    MAX_MESSAGE_LENGTH: int = Field(default=1000, ge=1, le=4000)

    LOG_LEVEL: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    @field_validator("AGY_MODEL")
    @classmethod
    def validate_model_name(cls, value: str) -> str:
        """Ensure the configured model identifier contains only safe characters."""
        cleaned = value.strip()
        if not _SAFE_MODEL_RE.match(cleaned):
            raise ValueError("AGY_MODEL contains invalid characters.")
        return cleaned

    @field_validator("CORS_ORIGINS")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        """Reject wildcard origins to prevent insecure open CORS."""
        origins = [item.strip() for item in value.split(",") if item.strip()]
        if "*" in origins:
            raise ValueError("Wildcard '*' is not permitted in CORS_ORIGINS.")
        return value

    @model_validator(mode="after")
    def validate_lan_binding(self) -> "Settings":
        """Fail closed when binding to a non-loopback host without LOCAL_APP_TOKEN."""
        if (
            self.AUTH_MODE == "dev_local_token"
            and not self.is_loopback_host
            and not self.LOCAL_APP_TOKEN.strip()
        ):
            raise ValueError(
                "LOCAL_APP_TOKEN must be configured when binding HOST to a non-loopback address."
            )
        return self

    @model_validator(mode="after")
    def validate_production_mode(self) -> "Settings":
        """Fail closed in production unless OIDC JWT auth and non-mock AI are configured."""
        if self.ENVIRONMENT != "production":
            return self
        if self.AUTH_MODE != "oidc_jwt":
            raise ValueError("Production ENVIRONMENT requires AUTH_MODE='oidc_jwt'.")
        if (
            not self.OIDC_ISSUER.strip()
            or not self.OIDC_AUDIENCE.strip()
            or not self.OIDC_JWKS_URL.strip()
        ):
            raise ValueError(
                "Production ENVIRONMENT requires non-empty OIDC_ISSUER, OIDC_AUDIENCE, and OIDC_JWKS_URL."
            )
        if self.AI_PROVIDER == "mock":
            raise ValueError("Production ENVIRONMENT cannot use AI_PROVIDER='mock'.")
        if self.ENABLE_DOCS is True:
            raise ValueError("Production ENVIRONMENT cannot enable OpenAPI docs (ENABLE_DOCS=True).")
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        """Return parsed list of allowed CORS origins."""
        return [item.strip() for item in self.CORS_ORIGINS.split(",") if item.strip()]

    @property
    def max_image_bytes(self) -> int:
        """Return maximum allowed upload size in bytes."""
        return self.MAX_IMAGE_SIZE_MB * 1024 * 1024

    @property
    def is_loopback_host(self) -> bool:
        """Return True if bound strictly to a loopback interface."""
        return self.HOST.strip().lower() in {"127.0.0.1", "localhost", "::1"}

    @property
    def docs_enabled(self) -> bool:
        """Return whether OpenAPI/Swagger docs should be exposed."""
        if self.ENVIRONMENT == "production":
            return False
        if self.ENABLE_DOCS is not None:
            return self.ENABLE_DOCS
        return self.is_loopback_host


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
