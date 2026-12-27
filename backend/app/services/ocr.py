"""Local Tesseract OCR service for Path B (OCR + Hydrogen text reasoning)."""

from __future__ import annotations

import asyncio
import shutil
import threading
import unicodedata
from dataclasses import dataclass
from io import BytesIO

import pytesseract
from PIL import Image, ImageOps
from pytesseract import TesseractError, TesseractNotFoundError

from app.config import Settings
from app.languages import get_language_spec
from app.providers.base import ProviderTimeoutError, ProviderUnavailableError
from app.schemas import Language

_DEFAULT_OCR_TIMEOUT_SECONDS = 15
_OCR_TESSERACT_CONFIG = "--psm 6"
_OCR_UPSCALE_MIN_SIDE_THRESHOLD = 800
_OCR_UPSCALE_MAX_DIM = 4096
_TESSERACT_CMD_LOCK = threading.Lock()


@dataclass(frozen=True)
class OCRResult:
    """Result of local OCR extraction."""

    text: str
    has_readable_text: bool


def _preprocess_for_ocr(img: Image.Image) -> Image.Image:
    """Apply Devanagari-safe preprocessing: EXIF orient, grayscale, autocontrast, and 2x upscale for small images."""
    transposed = ImageOps.exif_transpose(img)
    base = transposed if transposed is not None else img
    gray = base.convert("L")
    if transposed is not None and transposed is not img:
        transposed.close()

    contrasted = ImageOps.autocontrast(gray, cutoff=1)
    if contrasted is not gray:
        gray.close()

    width, height = contrasted.size
    if (
        min(width, height) < _OCR_UPSCALE_MIN_SIDE_THRESHOLD
        and max(width, height) * 2 <= _OCR_UPSCALE_MAX_DIM
    ):
        upscaled = contrasted.resize((width * 2, height * 2), Image.Resampling.BICUBIC)
        contrasted.close()
        return upscaled

    return contrasted


def _is_readable_char(ch: str) -> bool:
    """Return True for alphanumeric chars and Indic/Arabic combining marks."""
    if ch.isalnum():
        return True
    if "\u0600" <= ch <= "\u06ff" or "\u0900" <= ch <= "\u09ff":
        return unicodedata.category(ch).startswith(("L", "N", "M"))
    return False


class TesseractOCRService:
    """Runs local Tesseract OCR in a bounded thread without saving images."""

    def __init__(self, settings: Settings) -> None:
        self._tesseract_cmd = settings.TESSERACT_CMD.strip()
        self._languages = settings.OCR_LANGUAGES.strip() or "eng+hin"
        self._timeout_seconds = float(settings.OCR_TIMEOUT_SECONDS)

    def get_installed_languages(self) -> set[str]:
        """Return installed Tesseract language pack codes without exposing local paths."""
        target = self._tesseract_cmd or "tesseract"
        if shutil.which(target) is None:
            return set()

        try:
            if self._tesseract_cmd:
                with _TESSERACT_CMD_LOCK:
                    previous_cmd = pytesseract.pytesseract.tesseract_cmd
                    pytesseract.pytesseract.tesseract_cmd = self._tesseract_cmd
                    try:
                        return set(pytesseract.get_languages())
                    finally:
                        pytesseract.pytesseract.tesseract_cmd = previous_cmd
            return set(pytesseract.get_languages())
        except (TesseractNotFoundError, TesseractError, OSError, RuntimeError):
            return set()

    def is_available(self) -> bool:
        """Check whether the Tesseract executable and required language packs are available."""
        installed = self.get_installed_languages()
        if not installed:
            return False
        required = {lang.strip() for lang in self._languages.split("+") if lang.strip()}
        return required.issubset(installed)

    def _resolve_ocr_lang(self, language: Language) -> str:
        """Resolve Tesseract lang string for the requested language without eng fallback."""
        ocr_code = get_language_spec(language).ocr_code
        installed = self.get_installed_languages()
        if installed:
            if ocr_code not in installed:
                raise ProviderUnavailableError(
                    f"Required OCR language pack '{ocr_code}' is not installed."
                )
            if ocr_code != "eng" and "eng" in installed:
                return f"{ocr_code}+eng"
            return ocr_code
        return ocr_code

    async def extract_text(self, image_bytes: bytes, language: Language = "en") -> OCRResult:
        """Extract text from validated image bytes using Tesseract."""
        ocr_lang = self._resolve_ocr_lang(language)
        return await asyncio.to_thread(self._extract_sync, image_bytes, ocr_lang)

    def _extract_sync(self, image_bytes: bytes, ocr_lang: str) -> OCRResult:
        buf = BytesIO(image_bytes)
        img: Image.Image | None = None
        processed: Image.Image | None = None
        try:
            img = Image.open(buf)
            processed = _preprocess_for_ocr(img)
            if self._tesseract_cmd:
                with _TESSERACT_CMD_LOCK:
                    previous_cmd = pytesseract.pytesseract.tesseract_cmd
                    pytesseract.pytesseract.tesseract_cmd = self._tesseract_cmd
                    try:
                        raw_text = pytesseract.image_to_string(
                            processed,
                            lang=ocr_lang,
                            config=_OCR_TESSERACT_CONFIG,
                            timeout=self._timeout_seconds,
                        )
                    finally:
                        pytesseract.pytesseract.tesseract_cmd = previous_cmd
            else:
                raw_text = pytesseract.image_to_string(
                    processed,
                    lang=ocr_lang,
                    config=_OCR_TESSERACT_CONFIG,
                    timeout=self._timeout_seconds,
                )
        except TesseractNotFoundError as exc:
            raise ProviderUnavailableError(
                "Tesseract OCR executable is not installed or not configured in PATH/TESSERACT_CMD."
            ) from exc
        except TesseractError as exc:
            raise ProviderUnavailableError(
                f"Tesseract OCR failed (verify '{ocr_lang}' language pack is installed)."
            ) from exc
        except RuntimeError as exc:
            raise ProviderTimeoutError(
                f"Tesseract OCR timed out after {self._timeout_seconds:g}s."
            ) from exc
        finally:
            if processed is not None and processed is not img:
                processed.close()
            if img is not None:
                img.close()
            buf.close()

        cleaned = "\n".join(line.strip() for line in raw_text.splitlines() if line.strip())
        has_base_alnum = any(ch.isalnum() for ch in cleaned)
        readable_count = sum(1 for ch in cleaned if _is_readable_char(ch))
        has_hanzi = any("\u4e00" <= ch <= "\u9fff" for ch in cleaned)
        return OCRResult(
            text=cleaned,
            has_readable_text=has_base_alnum and (readable_count >= 2 or has_hanzi),
        )
