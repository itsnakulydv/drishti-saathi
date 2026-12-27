"""Provider abstractions and typed failure hierarchy."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any

from app.schemas import AIMode, HealthStatus, Language, ModelAnalyzePayload, ModelAskPayload
from app.validators import ValidatedImage


class ProviderError(Exception):
    """Base error for AI provider failures."""

    status_code: int = 502

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        if status_code is not None:
            self.status_code = status_code


class ProviderUnavailableError(ProviderError):
    """Raised when CLI, OCR, auth, or quota is unavailable (HTTP 503)."""

    status_code = 503


class ProviderTimeoutError(ProviderError):
    """Raised when inference exceeds configured timeout (HTTP 504)."""

    status_code = 504


class ProviderResponseError(ProviderError):
    """Raised when provider returns invalid JSON or fails schema validation (HTTP 502)."""

    status_code = 502


class ProviderAuthError(ProviderError):
    """Raised when BYOK provider credentials are missing, invalid, or unauthorized (HTTP 401)."""

    status_code = 401


class ProviderRateLimitError(ProviderError):
    """Raised when BYOK provider rate limit or quota is exceeded (HTTP 429)."""

    status_code = 429


class ProviderModelError(ProviderError):
    """Raised when the requested model is invalid or unsupported (HTTP 400)."""

    status_code = 400


@dataclass(frozen=True)
class ProviderHealth:
    """Non-quota-consuming readiness status for /health."""

    status: HealthStatus
    ai_mode: AIMode
    model: str | None


class VisionProvider(ABC):
    """Abstract interface for Drishti Saathi AI inference providers."""

    @abstractmethod
    def check_health(self) -> ProviderHealth:
        """Return honest readiness without consuming model quota."""

    @abstractmethod
    async def analyze_image(
        self, image: ValidatedImage, language: Language
    ) -> ModelAnalyzePayload:
        """Analyze an image and return a validated ModelAnalyzePayload."""

    @abstractmethod
    async def answer_question(
        self, question: str, context: dict[str, Any], language: Language
    ) -> ModelAskPayload:
        """Answer a follow-up question using stateless request-scoped context."""
