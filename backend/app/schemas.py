"""Pydantic request, response, and internal structured output schemas."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.languages import LanguageCode, TextDirection

Language = LanguageCode
AIMode = Literal["mock", "antigravity_cli"]
HealthStatus = Literal["ok", "degraded"]
ByokProvider = Literal["google_gemini"]
ByokConnectionStatus = Literal[
    "connected",
    "invalid_api_key",
    "quota_exceeded",
    "rate_limited",
    "provider_unavailable",
    "unsupported_model",
    "connection_failed",
]

ShortDetailItem = Annotated[str, Field(min_length=1, max_length=500)]


def _require_non_whitespace(value: str) -> str:
    """Ensure required string fields are not empty or whitespace-only."""
    if not value.strip():
        raise ValueError("Field must not be empty or whitespace only.")
    return value


def _validate_non_whitespace_items(items: list[str]) -> list[str]:
    """Ensure list items are not empty or whitespace-only."""
    for item in items:
        if not item.strip():
            raise ValueError("List items must not be empty or whitespace only.")
    return items


class HealthResponse(BaseModel):
    """Response model for GET /health."""

    model_config = ConfigDict(extra="forbid")

    status: HealthStatus
    service: str
    ai_mode: AIMode
    model: str | None
    version: str


class LanguageOption(BaseModel):
    """Public metadata for a supported language returned by GET /languages."""

    model_config = ConfigDict(extra="forbid")

    code: Language
    name: str
    native_name: str
    rank: int
    locale: str
    script: str
    direction: TextDirection
    tts_locale: str
    ocr_available: bool


class LanguagesResponse(BaseModel):
    """Response model for GET /languages."""

    model_config = ConfigDict(extra="forbid")

    languages: list[LanguageOption]


class AnalyzeResponse(BaseModel):
    """Response model for POST /analyze matching the frontend contract."""

    model_config = ConfigDict(extra="forbid")

    success: bool = True
    language: Language
    description: str = Field(..., min_length=1, max_length=3000)
    extracted_text: str = Field(default="", max_length=8000)
    important_details: list[ShortDetailItem] = Field(default_factory=list, max_length=30)
    action_summary: str = Field(..., min_length=1, max_length=1500)
    spoken_response: str = Field(..., min_length=1, max_length=1200)
    uncertainty: list[ShortDetailItem] = Field(default_factory=list, max_length=20)

    @field_validator("description", "action_summary", "spoken_response")
    @classmethod
    def check_required_strings(cls, value: str) -> str:
        return _require_non_whitespace(value)

    @field_validator("important_details", "uncertainty")
    @classmethod
    def check_list_items(cls, value: list[str]) -> list[str]:
        return _validate_non_whitespace_items(value)


class AskRequest(BaseModel):
    """Request model for POST /ask."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(..., min_length=1, max_length=2000)
    language: Language = "en"
    context: dict[str, Any] = Field(default_factory=dict)

    @field_validator("question")
    @classmethod
    def strip_and_require_non_empty(cls, value: str) -> str:
        """Ensure question is non-empty after stripping whitespace."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Question must not be empty or whitespace only.")
        return cleaned


class AskResponse(BaseModel):
    """Response model for POST /ask matching the frontend contract."""

    model_config = ConfigDict(extra="forbid")

    success: bool = True
    answer: str = Field(..., min_length=1, max_length=2000)
    spoken_response: str = Field(..., min_length=1, max_length=1200)
    uncertainty: list[ShortDetailItem] = Field(default_factory=list, max_length=20)

    @field_validator("answer", "spoken_response")
    @classmethod
    def check_required_strings(cls, value: str) -> str:
        return _require_non_whitespace(value)

    @field_validator("uncertainty")
    @classmethod
    def check_list_items(cls, value: list[str]) -> list[str]:
        return _validate_non_whitespace_items(value)


class ErrorResponse(BaseModel):
    """Consistent error payload for failed requests."""

    model_config = ConfigDict(extra="forbid")

    success: bool = False
    error: str
    detail: str | None = None


class ProviderTestRequest(BaseModel):
    """Request body for POST /ai/provider/test (API key is passed only in header)."""

    model_config = ConfigDict(extra="forbid")

    provider: ByokProvider = "google_gemini"
    model: str | None = Field(default=None, max_length=64)


class ProviderTestResponse(BaseModel):
    """Safe connection test result for POST /ai/provider/test."""

    model_config = ConfigDict(extra="forbid")

    success: bool
    provider: ByokProvider
    status: ByokConnectionStatus
    configured_model: str
    supported_models: list[str]
    diagnostic_code: str
    message: str


class ModelAnalyzePayload(BaseModel):
    """Strict schema expected from the AI provider for /analyze."""

    model_config = ConfigDict(extra="forbid")

    description: str = Field(..., min_length=1, max_length=3000)
    extracted_text: str = Field(default="", max_length=8000)
    important_details: list[ShortDetailItem] = Field(default_factory=list, max_length=30)
    action_summary: str = Field(..., min_length=1, max_length=1500)
    spoken_response: str = Field(..., min_length=1, max_length=1200)
    uncertainty: list[ShortDetailItem] = Field(default_factory=list, max_length=20)

    @field_validator("description", "action_summary", "spoken_response")
    @classmethod
    def check_required_strings(cls, value: str) -> str:
        return _require_non_whitespace(value)

    @field_validator("important_details", "uncertainty")
    @classmethod
    def check_list_items(cls, value: list[str]) -> list[str]:
        return _validate_non_whitespace_items(value)


class ModelAskPayload(BaseModel):
    """Strict schema expected from the AI provider for /ask."""

    model_config = ConfigDict(extra="forbid")

    answer: str = Field(..., min_length=1, max_length=2000)
    spoken_response: str = Field(..., min_length=1, max_length=1200)
    uncertainty: list[ShortDetailItem] = Field(default_factory=list, max_length=20)

    @field_validator("answer", "spoken_response")
    @classmethod
    def check_required_strings(cls, value: str) -> str:
        return _require_non_whitespace(value)

    @field_validator("uncertainty")
    @classmethod
    def check_list_items(cls, value: list[str]) -> list[str]:
        return _validate_non_whitespace_items(value)
