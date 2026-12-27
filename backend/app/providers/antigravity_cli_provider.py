"""Antigravity CLI (agy) provider for Gemini Hydrogen inference."""

from __future__ import annotations

import asyncio
import inspect
import json
import logging
import os
import shutil
import sys
import tempfile
from pathlib import Path
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from app.config import Settings
from app.prompts import build_ask_prompt, build_ocr_analyze_prompt
from app.providers.base import (
    ProviderError,
    ProviderHealth,
    ProviderResponseError,
    ProviderTimeoutError,
    ProviderUnavailableError,
    VisionProvider,
)
from app.schemas import Language, ModelAnalyzePayload, ModelAskPayload
from app.services.ocr import TesseractOCRService
from app.validators import ValidatedImage

logger = logging.getLogger(__name__)
_T = TypeVar("_T", bound=BaseModel)

_SCHEMA_DIR = Path(__file__).resolve().parent.parent / "json_schemas"
_ANALYZE_SCHEMA_PATH = _SCHEMA_DIR / "analyze_output.json"
_ASK_SCHEMA_PATH = _SCHEMA_DIR / "ask_output.json"

_MAX_STREAM_BYTES = 1024 * 1024  # 1 MB cap per subprocess stream
_STREAM_CHUNK_SIZE = 65_536
_MAX_PROMPT_CHARS = 28_000  # Safely below Windows 32,767-char CreateProcess limit
_TASKKILL_TIMEOUT_SECONDS = 3.0

_ENV_ALLOWLIST_UPPER = frozenset({
    "PATH",
    "PATHEXT",
    "SYSTEMROOT",
    "COMSPEC",
    "WINDIR",
    "TEMP",
    "TMP",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "HOME",
    "APPDATA",
    "LOCALAPPDATA",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "COMMONPROGRAMFILES",
})

_AUTH_OR_QUOTA_MARKERS = (
    "not authenticated",
    "login",
    "unauthorized",
    "quota",
    "rate limit",
    "429",
    "credits",
    "entitlement",
)


def _build_minimal_subprocess_env() -> dict[str, str]:
    """Build a minimal allowlisted environment for subprocesses, excluding secrets."""
    env: dict[str, str] = {}
    for key, value in os.environ.items():
        upper_key = key.upper()
        if upper_key == "LOCAL_APP_TOKEN":
            continue
        if upper_key in _ENV_ALLOWLIST_UPPER:
            env[key] = value
    return env


async def _read_stream_bounded(
    stream: asyncio.StreamReader | None,
    max_bytes: int = _MAX_STREAM_BYTES,
) -> tuple[bytes, bool]:
    """Read an asyncio stream incrementally up to max_bytes, draining excess."""
    if stream is None:
        return b"", False
    chunks: list[bytes] = []
    total = 0
    truncated = False
    while True:
        chunk = await stream.read(_STREAM_CHUNK_SIZE)
        if not chunk:
            break
        if not truncated:
            remaining = max_bytes - total
            if remaining > 0:
                chunks.append(chunk[:remaining])
                total += min(len(chunk), remaining)
            if len(chunk) > remaining:
                truncated = True
    return b"".join(chunks), truncated


async def _terminate_process_tree(proc: asyncio.subprocess.Process) -> None:
    """Terminate a subprocess and its Windows child process tree without using a shell."""
    if getattr(proc, "returncode", None) is not None:
        return

    pid = getattr(proc, "pid", None)
    if sys.platform == "win32" and isinstance(pid, int):
        try:
            killer = await asyncio.create_subprocess_exec(
                "taskkill",
                "/F",
                "/T",
                "/PID",
                str(pid),
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
            await asyncio.wait_for(killer.wait(), timeout=_TASKKILL_TIMEOUT_SECONDS)
        except (asyncio.TimeoutError, FileNotFoundError, OSError):
            pass

    if getattr(proc, "returncode", None) is None:
        try:
            proc.kill()
        except (ProcessLookupError, OSError):
            pass

    wait_fn = getattr(proc, "wait", None)
    if callable(wait_fn):
        try:
            wait_coro = wait_fn()
            if inspect.isawaitable(wait_coro):
                await asyncio.wait_for(wait_coro, timeout=2.0)
        except (asyncio.TimeoutError, ProcessLookupError, OSError):
            pass


_EMPTY_OCR_COPY: dict[Language, tuple[str, str, str, list[str]]] = {
    "en": (
        "No readable text could be extracted from the image. Visual interpretation "
        "of objects, layouts, or scenes is unavailable in OCR-only processing mode.",
        "Please retake the photo in brighter, clearer lighting with the text centered, "
        "or ask someone nearby for assistance.",
        "I could not find any readable text in this image. Please try taking a clearer "
        "photo in good lighting.",
        [
            "Readable text could not be extracted by local OCR.",
            "Visual interpretation of objects, layouts, signs, or diagrams is unavailable in OCR-only mode.",
        ],
    ),
    "zh": (
        "未能从图片中提取到可读文字。在仅OCR模式下，无法理解图片中的物体、布局或场景。",
        "请在光线更充足、对焦更清晰的条件下将文字居中后重新拍照，或向身边的人寻求帮助。",
        "无法在这张图片中识别到清晰的文字。请在光线良好的地方重新拍摄。",
        [
            "本地OCR未能提取到可读文字。",
            "在仅OCR模式下，无法对物体、布局、标识或图表进行视觉解读。",
        ],
    ),
    "hi": (
        "इस छवि से कोई पढ़ने योग्य टेक्स्ट नहीं मिल सका। केवल OCR मोड में "
        "बिना टेक्स्ट के छवि की दृश्य जानकारी समझना संभव नहीं है।",
        "कृपया बेहतर रोशनी और साफ फोकस के साथ दोबारा फोटो लें, "
        "या पास में मौजूद किसी व्यक्ति की मदद लें।",
        "इस फोटो से कोई साफ टेक्स्ट नहीं पढ़ा जा सका। कृपया बेहतर रोशनी में "
        "दोबारा फोटो लें।",
        [
            "स्थानीय OCR द्वारा पढ़ने योग्य टेक्स्ट नहीं निकाला जा सका।",
            "केवल OCR मोड में वस्तुओं, लेआउट, संकेतों या चित्रों की दृश्य व्याख्या उपलब्ध नहीं है।",
        ],
    ),
    "es": (
        "No se pudo extraer texto legible de la imagen. En el modo solo OCR, no es "
        "posible interpretar objetos, diseños ni escenas visuales.",
        "Por favor, tome la foto nuevamente con mejor iluminación y enfoque, con el texto "
        "centrado, o pida ayuda a alguien cercano.",
        "No pude encontrar texto legible en esta imagen. Por favor, intente tomar una "
        "foto más clara con buena luz.",
        [
            "El OCR local no pudo extraer texto legible.",
            "La interpretación visual de objetos, diseños, señales o diagramas no está disponible en modo solo OCR.",
        ],
    ),
    "ar": (
        "تعذر استخراج نص مقروء من الصورة. في وضع التعرف الضوئي على النصوص فقط، "
        "لا يتوفر التفسير البصري للأشياء أو التخطيطات أو المشاهد.",
        "يرجى إعادة التقاط الصورة في إضاءة أوضح مع توسيط النص، أو طلب المساعدة من شخص قريب.",
        "لم أتمكن من قراءة أي نص واضح في هذه الصورة. يرجى التقاط صورة أوضح في إضاءة جيدة.",
        [
            "تعذر على أداة OCR المحلية استخراج نص مقروء.",
            "التفسير البصري للأشياء أو التخطيطات أو اللوحات غير متاح في وضع OCR فقط.",
        ],
    ),
    "fr": (
        "Aucun texte lisible n'a pu être extrait de l'image. En mode OCR uniquement, "
        "l'interprétation visuelle des objets, des mises en page ou des scènes est indisponible.",
        "Veuillez reprendre la photo dans un éclairage plus vif et net en centrant le texte, "
        "ou demandez de l'aide à une personne à proximité.",
        "Je n'ai trouvé aucun texte lisible dans cette image. Veuillez prendre une photo "
        "plus nette sous un bon éclairage.",
        [
            "Le moteur OCR local n'a pas pu extraire de texte lisible.",
            "L'interprétation visuelle des objets, mises en page ou panneaux est indisponible en mode OCR uniquement.",
        ],
    ),
    "bn": (
        "এই ছবি থেকে কোনো পড়ার যোগ্য লেখা পাওয়া যায়নি। শুধুমাত্র OCR মোডে লেখা "
        "ছাড়া ছবির দৃশ্যমান বস্তু বা বিন্যাস বোঝা সম্ভব নয়।",
        "অনুগ্রহ করে ভালো আলো ও পরিষ্কার ফোকাসে লেখাটি মাঝখানে রেখে আবার ছবি তুলুন, "
        "অথবা কাছের কারো সাহায্য নিন।",
        "এই ছবি থেকে কোনো পরিষ্কার লেখা পড়া যায়নি। অনুগ্রহ করে ভালো আলোতে আবার ছবি তুলুন।",
        [
            "স্থানীয় OCR দ্বারা পড়ার যোগ্য লেখা শনাক্ত করা যায়নি।",
            "শুধুমাত্র OCR মোডে বস্তু, বিন্যাস বা চিহ্নের দৃশ্যমান ব্যাখ্যা উপলব্ধ নয়।",
        ],
    ),
    "pt": (
        "Não foi possível extrair texto legível da imagem. No modo somente OCR, a "
        "interpretação visual de objetos, layouts ou cenas não está disponível.",
        "Por favor, tire a foto novamente com melhor iluminação e foco, centralizando o "
        "texto, ou peça ajuda a alguém por perto.",
        "Não consegui encontrar nenhum texto legível nesta imagem. Tente tirar uma foto "
        "mais nítida com boa iluminação.",
        [
            "O OCR local não conseguiu extrair texto legível.",
            "A interpretação visual de objetos, layouts, placas ou diagramas não está disponível no modo somente OCR.",
        ],
    ),
    "id": (
        "Tidak ada teks yang dapat dibaca dari gambar ini. Dalam mode khusus OCR, "
        "interpretasi visual objek, tata letak, atau suasana tidak tersedia.",
        "Silakan ambil ulang foto dengan pencahayaan yang lebih terang dan fokus yang jelas, "
        "atau minta bantuan orang di sekitar Anda.",
        "Saya tidak dapat menemukan teks yang terbaca di gambar ini. Silakan ambil foto "
        "yang lebih jelas dengan cahaya yang cukup.",
        [
            "OCR lokal tidak dapat mengekstrak teks yang terbaca.",
            "Interpretasi visual objek, tata letak, rambu, atau diagram tidak tersedia dalam mode khusus OCR.",
        ],
    ),
    "ur": (
        "اس تصویر سے کوئی قابلِ مطالعہ متن حاصل نہیں ہو سکا۔ صرف OCR موڈ میں متن کے بغیر "
        "اشیا، ترتیب یا مناظر کی بصری تشریح دستیاب نہیں ہے۔",
        "براہِ کرم بہتر روشنی اور صاف فوکس کے ساتھ متن کو درمیان میں رکھ کر دوبارہ تصویر لیں، "
        "یا قریب موجود کسی شخص سے مدد لیں۔",
        "اس تصویر میں کوئی صاف متن نہیں مل سکا۔ براہِ کرم اچھی روشنی میں دوبارہ تصویر لیں۔",
        [
            "مقامی OCR قابلِ مطالعہ متن نکالنے میں ناکام رہا۔",
            "صرف OCR موڈ میں اشیا، ترتیب، علامات یا خاکوں کی بصری تشریح دستیاب نہیں ہے۔",
        ],
    ),
}


def _empty_ocr_payload(language: Language) -> ModelAnalyzePayload:
    """Return an honest, schema-valid response when OCR extracts no readable text."""
    description, action_summary, spoken_response, uncertainty = _EMPTY_OCR_COPY[language]
    return ModelAnalyzePayload(
        description=description,
        extracted_text="",
        important_details=[],
        action_summary=action_summary,
        spoken_response=spoken_response,
        uncertainty=uncertainty,
    )


class AntigravityCLIProvider(VisionProvider):
    """Runs Gemini Hydrogen inference via the documented Antigravity CLI (agy)."""

    def __init__(self, settings: Settings, ocr_service: TesseractOCRService) -> None:
        self._settings = settings
        self._ocr = ocr_service
        self._semaphore = asyncio.Semaphore(settings.AI_MAX_CONCURRENCY)

    def check_health(self) -> ProviderHealth:
        """Check CLI binary presence without consuming model quota."""
        cli_found = shutil.which(self._settings.AGY_CLI_PATH) is not None
        ocr_ok = (
            self._settings.IMAGE_PROCESSING_MODE != "ocr_then_hydrogen"
            or self._ocr.is_available()
        )
        status = "ok" if (cli_found and ocr_ok) else "degraded"
        return ProviderHealth(
            status=status,
            ai_mode="antigravity_cli",
            model=self._settings.AGY_MODEL,
        )

    async def analyze_image(
        self, image: ValidatedImage, language: Language
    ) -> ModelAnalyzePayload:
        """Analyze an uploaded image via Path B (OCR + Hydrogen) or fail if native_cli."""
        if self._settings.IMAGE_PROCESSING_MODE == "native_cli":
            raise ProviderUnavailableError(
                "Native headless image input for agy CLI is not verified. "
                "Set IMAGE_PROCESSING_MODE=ocr_then_hydrogen."
            )

        try:
            async with self._semaphore:
                ocr_result = await self._ocr.extract_text(image.data, language=language)
        finally:
            try:
                object.__setattr__(image, "data", b"")
            except (AttributeError, TypeError):
                pass

        if not ocr_result.has_readable_text:
            return _empty_ocr_payload(language)

        prompt = build_ocr_analyze_prompt(ocr_result.text, language)
        payload = await self._invoke_cli_with_retries(
            prompt=prompt,
            schema_path=_ANALYZE_SCHEMA_PATH,
            response_model=ModelAnalyzePayload,
        )
        if not payload.extracted_text.strip():
            payload = payload.model_copy(update={"extracted_text": ocr_result.text[:8000]})
        return payload

    async def answer_question(
        self, question: str, context: dict[str, Any], language: Language
    ) -> ModelAskPayload:
        """Answer a stateless follow-up question using Hydrogen via agy CLI."""
        prompt = build_ask_prompt(question=question, context=context, language=language)
        return await self._invoke_cli_with_retries(
            prompt=prompt,
            schema_path=_ASK_SCHEMA_PATH,
            response_model=ModelAskPayload,
        )

    async def _invoke_cli_with_retries(
        self,
        prompt: str,
        schema_path: Path,
        response_model: type[_T],
    ) -> _T:
        if len(prompt) > _MAX_PROMPT_CHARS:
            raise ProviderError(
                "Prompt exceeds safe command-line length limit.",
                status_code=413,
            )

        if shutil.which(self._settings.AGY_CLI_PATH) is None:
            raise ProviderUnavailableError(
                f"Antigravity CLI executable '{self._settings.AGY_CLI_PATH}' is not installed or not in PATH."
            )

        attempts = 1 + self._settings.AI_MAX_RETRIES
        last_error: ProviderError | None = None

        for attempt in range(attempts):
            try:
                async with self._semaphore:
                    return await self._invoke_cli_once(prompt, schema_path, response_model)
            except (ProviderUnavailableError, ProviderTimeoutError):
                raise
            except (ProviderResponseError, ProviderError) as exc:
                last_error = exc
                if attempt + 1 >= attempts:
                    raise
                logger.warning("Retrying Antigravity CLI call after transient failure (attempt %d).", attempt + 1)

        assert last_error is not None
        raise last_error

    async def _read_bounded_streams(
        self, proc: asyncio.subprocess.Process
    ) -> tuple[bytes, bytes, bool, bool]:
        """Read stdout and stderr concurrently up to _MAX_STREAM_BYTES each, then wait."""
        (stdout_bytes, stdout_truncated), (stderr_bytes, stderr_truncated) = await asyncio.gather(
            _read_stream_bounded(proc.stdout, _MAX_STREAM_BYTES),
            _read_stream_bounded(proc.stderr, _MAX_STREAM_BYTES),
        )
        await proc.wait()
        return stdout_bytes, stderr_bytes, stdout_truncated, stderr_truncated

    async def _invoke_cli_once(
        self,
        prompt: str,
        schema_path: Path,
        response_model: type[_T],
    ) -> _T:
        cmd = [
            self._settings.AGY_CLI_PATH,
            "-p",
            prompt,
            "--model",
            self._settings.AGY_MODEL,
            "--output-format",
            "json",
            "--json-schema",
            str(schema_path),
            "--sandbox",
        ]

        with tempfile.TemporaryDirectory(prefix="ds_agy_", ignore_cleanup_errors=True) as isolated_cwd:
            try:
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    cwd=isolated_cwd,
                    env=_build_minimal_subprocess_env(),
                )
            except FileNotFoundError as exc:
                raise ProviderUnavailableError(
                    f"Antigravity CLI executable '{self._settings.AGY_CLI_PATH}' was not found."
                ) from exc
            except OSError as exc:
                raise ProviderUnavailableError("Unable to launch Antigravity CLI process.") from exc

            try:
                stdout_bytes, stderr_bytes, stdout_truncated, _ = await asyncio.wait_for(
                    self._read_bounded_streams(proc),
                    timeout=float(self._settings.AI_TIMEOUT_SECONDS),
                )
            except asyncio.TimeoutError as exc:
                await _terminate_process_tree(proc)
                raise ProviderTimeoutError(
                    f"Antigravity CLI timed out after {self._settings.AI_TIMEOUT_SECONDS}s."
                ) from exc
            except asyncio.CancelledError:
                await _terminate_process_tree(proc)
                raise

        if stdout_truncated:
            raise ProviderResponseError("Antigravity CLI output exceeded maximum allowed size.")

        stdout_text = stdout_bytes.decode("utf-8", errors="replace").strip()
        stderr_text = stderr_bytes.decode("utf-8", errors="replace").strip()

        if proc.returncode != 0:
            lowered = f"{stderr_text}\n{stdout_text}".lower()
            if any(marker in lowered for marker in _AUTH_OR_QUOTA_MARKERS):
                raise ProviderUnavailableError(
                    "Antigravity CLI authentication or quota is unavailable."
                )
            raise ProviderError(
                f"Antigravity CLI exited with status {proc.returncode}.",
                status_code=502,
            )

        if not stdout_text:
            raise ProviderResponseError("Antigravity CLI returned an empty response.")

        return self._parse_cli_envelope(stdout_text, response_model)

    def _parse_cli_envelope(self, stdout_text: str, response_model: type[_T]) -> _T:
        """Parse CLI JSON envelope, check status, and validate structured_output."""
        try:
            envelope = json.loads(stdout_text)
        except json.JSONDecodeError as exc:
            raise ProviderResponseError("Antigravity CLI returned invalid JSON output.") from exc

        if not isinstance(envelope, dict):
            raise ProviderResponseError("Antigravity CLI output must be a JSON object.")

        if envelope.get("is_error") is True or envelope.get("status") == "error":
            err_msg = str(envelope.get("error") or "CLI execution failed").lower()
            if any(marker in err_msg for marker in _AUTH_OR_QUOTA_MARKERS):
                raise ProviderUnavailableError("Antigravity CLI reported an auth or quota error.")
            raise ProviderResponseError("Antigravity CLI reported an execution error.")

        candidate: Any = envelope.get("structured_output")
        if candidate is None and "result" in envelope:
            raw_result = envelope["result"]
            if isinstance(raw_result, str):
                try:
                    candidate = json.loads(raw_result)
                except json.JSONDecodeError as exc:
                    raise ProviderResponseError("Model result was not valid JSON.") from exc
            elif isinstance(raw_result, dict):
                candidate = raw_result
        if candidate is None and all(k in envelope for k in response_model.model_fields):
            candidate = envelope

        if not isinstance(candidate, dict):
            raise ProviderResponseError("Antigravity CLI response is missing structured_output.")

        try:
            return response_model.model_validate(candidate)
        except ValidationError as exc:
            raise ProviderResponseError("Model output failed strict schema validation.") from exc
