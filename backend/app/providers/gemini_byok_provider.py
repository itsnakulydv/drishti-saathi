"""Request-scoped Google Gemini BYOK (Bring Your Own Key) provider via REST API."""

from __future__ import annotations

import base64
import json
from pathlib import Path
from typing import Any

import httpx
from pydantic import BaseModel, ValidationError

from app.prompts import build_ask_prompt, build_vision_analyze_prompt
from app.providers.base import (
    ProviderAuthError,
    ProviderHealth,
    ProviderModelError,
    ProviderRateLimitError,
    ProviderResponseError,
    ProviderTimeoutError,
    ProviderUnavailableError,
    VisionProvider,
)
from app.schemas import Language, ModelAnalyzePayload, ModelAskPayload
from app.validators import ValidatedImage

_GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
_SCHEMA_DIR = Path(__file__).resolve().parent.parent / "json_schemas"
_ANALYZE_SCHEMA: dict[str, Any] = json.loads(
    (_SCHEMA_DIR / "analyze_output.json").read_text(encoding="utf-8")
)
_ASK_SCHEMA: dict[str, Any] = json.loads(
    (_SCHEMA_DIR / "ask_output.json").read_text(encoding="utf-8")
)


class GeminiBYOKProvider(VisionProvider):
    """Stateless, request-scoped Google Gemini provider using a user-supplied API key."""

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-3.8-flash",
        timeout_seconds: int = 30,
    ) -> None:
        cleaned_key = api_key.strip()
        if not cleaned_key:
            raise ProviderAuthError("Google Gemini API key is required.")
        self._api_key = cleaned_key
        self._model = model.strip() or "gemini-3.8-flash"
        self._timeout_seconds = max(1.0, float(timeout_seconds))

    def __repr__(self) -> str:
        return f"GeminiBYOKProvider(model={self._model!r}, api_key='***REDACTED***')"

    def check_health(self) -> ProviderHealth:
        """Return provider metadata without consuming quota or exposing secrets."""
        return ProviderHealth(
            status="ok",
            ai_mode="antigravity_cli",
            model=self._model,
        )

    async def validate_connection(self) -> dict[str, Any]:
        """Verify the API key and model availability via Google Gemini /v1beta/models."""
        url = f"{_GEMINI_API_BASE}/models"
        headers = {"x-goog-api-key": self._api_key}
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(self._timeout_seconds)
            ) as client:
                response = await client.get(url, headers=headers)
        except httpx.TimeoutException as exc:
            raise ProviderTimeoutError(
                f"Google Gemini connection test timed out after {self._timeout_seconds:g}s."
            ) from exc
        except httpx.RequestError as exc:
            raise ProviderUnavailableError(
                "Unable to reach Google Gemini API."
            ) from exc

        self._raise_for_http_status(response)

        try:
            payload = response.json()
        except ValueError as exc:
            raise ProviderResponseError(
                "Google Gemini returned invalid JSON from /models."
            ) from exc

        if not isinstance(payload, dict) or not isinstance(payload.get("models"), list):
            raise ProviderResponseError(
                "Google Gemini /models response had an unexpected format."
            )

        supported_models: list[str] = []
        for entry in payload["models"]:
            if not isinstance(entry, dict):
                continue
            methods = entry.get("supportedGenerationMethods") or []
            if "generateContent" not in methods:
                continue
            raw_name = str(entry.get("name") or "").strip()
            if raw_name.startswith("models/"):
                raw_name = raw_name[len("models/") :]
            if raw_name:
                supported_models.append(raw_name)

        if self._model and supported_models and self._model not in supported_models:
            return {
                "connected": False,
                "provider": "google_gemini",
                "configured_model": self._model,
                "supported_models": supported_models,
                "diagnostic_code": "unsupported_model",
            }

        return {
            "connected": True,
            "provider": "google_gemini",
            "configured_model": self._model,
            "supported_models": supported_models,
            "diagnostic_code": "connected",
        }

    async def analyze_image(
        self, image: ValidatedImage, language: Language
    ) -> ModelAnalyzePayload:
        """Analyze an image using native multimodal Gemini BYOK inference."""
        try:
            b64_image = base64.b64encode(image.data).decode("ascii")
        finally:
            try:
                object.__setattr__(image, "data", b"")
            except (AttributeError, TypeError):
                pass

        body: dict[str, Any] = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": build_vision_analyze_prompt(language)},
                        {
                            "inline_data": {
                                "mime_type": image.mime_type,
                                "data": b64_image,
                            }
                        },
                    ],
                }
            ],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": _ANALYZE_SCHEMA,
            },
        }
        return await self._generate_structured(body, ModelAnalyzePayload)

    async def answer_question(
        self, question: str, context: dict[str, Any], language: Language
    ) -> ModelAskPayload:
        """Answer a stateless follow-up question using Gemini BYOK inference."""
        body: dict[str, Any] = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": build_ask_prompt(
                                question=question,
                                context=context,
                                language=language,
                            )
                        }
                    ],
                }
            ],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": _ASK_SCHEMA,
            },
        }
        return await self._generate_structured(body, ModelAskPayload)

    async def _generate_structured(
        self,
        body: dict[str, Any],
        response_model: type[BaseModel],
    ) -> Any:
        url = f"{_GEMINI_API_BASE}/models/{self._model}:generateContent"
        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(self._timeout_seconds)
            ) as client:
                response = await client.post(url, headers=headers, json=body)
        except httpx.TimeoutException as exc:
            raise ProviderTimeoutError(
                f"Google Gemini request timed out after {self._timeout_seconds:g}s."
            ) from exc
        except httpx.RequestError as exc:
            raise ProviderUnavailableError(
                "Unable to reach Google Gemini API."
            ) from exc

        self._raise_for_http_status(response)

        try:
            envelope = response.json()
        except ValueError as exc:
            raise ProviderResponseError(
                "Google Gemini returned invalid JSON."
            ) from exc

        if not isinstance(envelope, dict):
            raise ProviderResponseError("Google Gemini response must be a JSON object.")

        candidates = envelope.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            raise ProviderResponseError(
                "Google Gemini response contained no output candidates."
            )

        first = candidates[0]
        content = first.get("content") if isinstance(first, dict) else None
        parts = content.get("parts") if isinstance(content, dict) else None
        if not isinstance(parts, list) or not parts:
            raise ProviderResponseError(
                "Google Gemini response candidate contained no text parts."
            )

        raw_text = parts[0].get("text") if isinstance(parts[0], dict) else None
        if not isinstance(raw_text, str) or not raw_text.strip():
            raise ProviderResponseError(
                "Google Gemini returned an empty text response."
            )

        try:
            parsed = json.loads(raw_text)
        except ValueError as exc:
            raise ProviderResponseError(
                "Google Gemini model output was not valid JSON."
            ) from exc

        if not isinstance(parsed, dict):
            raise ProviderResponseError(
                "Google Gemini structured output must be a JSON object."
            )

        try:
            return response_model.model_validate(parsed)
        except ValidationError as exc:
            raise ProviderResponseError(
                "Google Gemini output failed strict schema validation."
            ) from exc

    def _raise_for_http_status(self, response: httpx.Response) -> None:
        status = response.status_code
        if 200 <= status < 300:
            return
        if status in (401, 403):
            raise ProviderAuthError(
                "Google Gemini API key was rejected or lacks permission."
            )
        if status == 429:
            raise ProviderRateLimitError(
                "Google Gemini API rate limit or quota exceeded."
            )
        if status in (400, 404):
            raise ProviderModelError(
                f"Google Gemini rejected model '{self._model}' or request parameters."
            )
        if status >= 500:
            raise ProviderUnavailableError(
                "Google Gemini service is temporarily unavailable."
            )
        raise ProviderResponseError(
            f"Google Gemini returned unexpected HTTP status {status}."
        )
