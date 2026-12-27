"""Application service orchestrating validation, provider calls, and contract mapping."""

from __future__ import annotations

from typing import Any

from app.providers.base import ProviderHealth, VisionProvider
from app.schemas import AnalyzeResponse, AskResponse, Language
from app.validators import ValidatedImage


class AccessibilityService:
    """Coordinates image analysis and stateless follow-up Q&A."""

    def __init__(self, provider: VisionProvider) -> None:
        self._provider = provider

    def get_health(self) -> ProviderHealth:
        """Return provider readiness without consuming model quota."""
        return self._provider.check_health()

    async def analyze(
        self, image: ValidatedImage, language: Language
    ) -> AnalyzeResponse:
        """Analyze a validated image and map to the exact AnalyzeResponse contract."""
        payload = await self._provider.analyze_image(image=image, language=language)
        return AnalyzeResponse(
            success=True,
            language=language,
            description=payload.description,
            extracted_text=payload.extracted_text,
            important_details=payload.important_details,
            action_summary=payload.action_summary,
            spoken_response=payload.spoken_response,
            uncertainty=payload.uncertainty,
        )

    async def ask(
        self, question: str, context: dict[str, Any], language: Language
    ) -> AskResponse:
        """Answer a stateless follow-up question and map to the exact AskResponse contract."""
        payload = await self._provider.answer_question(
            question=question,
            context=context,
            language=language,
        )
        return AskResponse(
            success=True,
            answer=payload.answer,
            spoken_response=payload.spoken_response,
            uncertainty=payload.uncertainty,
        )
