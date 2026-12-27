"""Single source of truth for supported Drishti Saathi languages (2026 Ethnologue Top 10)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

LanguageCode = Literal["en", "zh", "hi", "es", "ar", "fr", "bn", "pt", "id", "ur"]
TextDirection = Literal["ltr", "rtl"]


@dataclass(frozen=True)
class LanguageSpec:
    """Metadata, OCR mapping, TTS locale, and prompt instructions for a supported language."""

    code: LanguageCode
    name: str
    native_name: str
    rank: int
    locale: str
    script: str
    direction: TextDirection
    ocr_code: str
    tts_locale: str
    output_instructions: str


LANGUAGE_SPECS: tuple[LanguageSpec, ...] = (
    LanguageSpec(
        code="en",
        name="English",
        native_name="English",
        rank=1,
        locale="en-US",
        script="Latn",
        direction="ltr",
        ocr_code="eng",
        tts_locale="en-US",
        output_instructions=(
            "Respond in clear, concise, accessible English suitable for screen readers "
            "and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="zh",
        name="Mandarin Chinese",
        native_name="中文（普通话）",
        rank=2,
        locale="zh-CN",
        script="Hans",
        direction="ltr",
        ocr_code="chi_sim",
        tts_locale="zh-CN",
        output_instructions=(
            "Respond in clear, natural Simplified Chinese (Mandarin, 中文（普通话）) using "
            "Simplified Chinese characters (Hans), suitable for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="hi",
        name="Hindi",
        native_name="हिन्दी",
        rank=3,
        locale="hi-IN",
        script="Deva",
        direction="ltr",
        ocr_code="hin",
        tts_locale="hi-IN",
        output_instructions=(
            "Respond in clear, natural Hindi written in Devanagari script (हिन्दी), never "
            "Romanized Hinglish, suitable for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="es",
        name="Spanish",
        native_name="Español",
        rank=4,
        locale="es-419",
        script="Latn",
        direction="ltr",
        ocr_code="spa",
        tts_locale="es-419",
        output_instructions=(
            "Respond in clear, natural Latin American Spanish (Español, es-419) suitable "
            "for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="ar",
        name="Standard Arabic",
        native_name="العربية الفصحى",
        rank=5,
        locale="ar",
        script="Arab",
        direction="rtl",
        ocr_code="ara",
        tts_locale="ar",
        output_instructions=(
            "Respond in clear, natural Modern Standard Arabic (العربية الفصحى) in Arabic "
            "script (RTL), suitable for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="fr",
        name="French",
        native_name="Français",
        rank=6,
        locale="fr-FR",
        script="Latn",
        direction="ltr",
        ocr_code="fra",
        tts_locale="fr-FR",
        output_instructions=(
            "Respond in clear, natural French (Français, fr-FR) suitable for screen readers "
            "and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="bn",
        name="Bengali",
        native_name="বাংলা",
        rank=7,
        locale="bn-BD",
        script="Beng",
        direction="ltr",
        ocr_code="ben",
        tts_locale="bn-BD",
        output_instructions=(
            "Respond in clear, natural Bengali written in Bengali script (বাংলা, bn-BD), "
            "never Romanized Bengali, suitable for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="pt",
        name="Portuguese",
        native_name="Português",
        rank=8,
        locale="pt-BR",
        script="Latn",
        direction="ltr",
        ocr_code="por",
        tts_locale="pt-BR",
        output_instructions=(
            "Respond in clear, natural Brazilian Portuguese (Português do Brasil, pt-BR) "
            "suitable for screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="id",
        name="Indonesian",
        native_name="Bahasa Indonesia",
        rank=9,
        locale="id-ID",
        script="Latn",
        direction="ltr",
        ocr_code="ind",
        tts_locale="id-ID",
        output_instructions=(
            "Respond in clear, natural Indonesian (Bahasa Indonesia, id-ID) suitable for "
            "screen readers and text-to-speech."
        ),
    ),
    LanguageSpec(
        code="ur",
        name="Urdu",
        native_name="اردو",
        rank=10,
        locale="ur-PK",
        script="Arab",
        direction="rtl",
        ocr_code="urd",
        tts_locale="ur-PK",
        output_instructions=(
            "Respond in clear, natural Urdu written in Urdu Arabic/Nastaliq script "
            "(اردو, ur-PK, RTL), never Romanized Urdu, suitable for screen readers and "
            "text-to-speech."
        ),
    ),
)

SUPPORTED_LANGUAGE_CODES: tuple[LanguageCode, ...] = tuple(spec.code for spec in LANGUAGE_SPECS)
_LANGUAGE_BY_CODE: dict[str, LanguageSpec] = {spec.code: spec for spec in LANGUAGE_SPECS}


def get_language_spec(code: str) -> LanguageSpec:
    """Return the LanguageSpec for a supported language code, or raise ValueError."""
    spec = _LANGUAGE_BY_CODE.get(code)
    if spec is None:
        raise ValueError(f"Unsupported language code: {code!r}")
    return spec


def list_language_specs() -> list[LanguageSpec]:
    """Return all supported LanguageSpec entries in Ethnologue rank order."""
    return list(LANGUAGE_SPECS)
