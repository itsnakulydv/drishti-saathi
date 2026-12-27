"""Input validation for uploaded images and stateless /ask payloads."""

from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from io import BytesIO
from typing import Any
from weakref import WeakKeyDictionary

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.config import Settings
from app.languages import SUPPORTED_LANGUAGE_CODES
from app.schemas import AskRequest

ALLOWED_IMAGE_FORMATS: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

ALLOWED_CONTEXT_KEYS: frozenset[str] = frozenset(
    {
        "description",
        "extracted_text",
        "important_details",
        "action_summary",
        "uncertainty",
        "history",
        "conversation_history",
        "language",
    }
)

_CONTEXT_STRING_LIMITS: dict[str, int] = {
    "description": 3000,
    "extracted_text": 8000,
    "action_summary": 1500,
}

_CONTEXT_LIST_LIMITS: dict[str, tuple[int, int]] = {
    "important_details": (30, 500),
    "uncertainty": (20, 500),
}

_CHUNK_SIZE = 256 * 1024  # 256 KB bounded read chunks
_IMAGE_DECODE_CONCURRENCY = 4
_DECODE_SEMAPHORES: WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Semaphore] = (
    WeakKeyDictionary()
)


def _get_image_decode_semaphore() -> asyncio.Semaphore:
    """Return a loop-local semaphore bounding concurrent Pillow image decodes."""
    loop = asyncio.get_running_loop()
    sem = _DECODE_SEMAPHORES.get(loop)
    if sem is None:
        sem = asyncio.Semaphore(_IMAGE_DECODE_CONCURRENCY)
        _DECODE_SEMAPHORES[loop] = sem
    return sem


@dataclass(frozen=True)
class ValidatedImage:
    """Validated image metadata and bytes (never persisted by app code)."""

    data: bytes
    mime_type: str
    image_format: str
    width: int
    height: int


async def validate_image_upload(file: UploadFile, settings: Settings) -> ValidatedImage:
    """Read, size-check, and Pillow-verify an uploaded image."""
    chunks: list[bytes] = []
    total_bytes = 0
    max_bytes = settings.max_image_bytes

    try:
        while True:
            chunk = await file.read(_CHUNK_SIZE)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > max_bytes:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail=f"Image exceeds maximum allowed size of {settings.MAX_IMAGE_SIZE_MB} MB.",
                )
            chunks.append(chunk)

        if total_bytes == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )

        raw_bytes = b"".join(chunks)
        chunks.clear()
    finally:
        await file.close()

    async with _get_image_decode_semaphore():
        return await asyncio.to_thread(_decode_and_verify_image, raw_bytes, settings)


def _decode_and_verify_image(raw_bytes: bytes, settings: Settings) -> ValidatedImage:
    """Verify decoded image format, dimensions, and pixel count via Pillow."""
    buf = BytesIO(raw_bytes)
    verify_img: Image.Image | None = None
    inspect_img: Image.Image | None = None

    try:
        try:
            verify_img = Image.open(buf)
            verify_img.verify()
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
            OSError,
            ValueError,
        ) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid, corrupt, or unsafe image file.",
            ) from exc

        if buf.closed:
            buf = BytesIO(raw_bytes)
        else:
            buf.seek(0)
        try:
            inspect_img = Image.open(buf)
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
            OSError,
            ValueError,
        ) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to decode uploaded image.",
            ) from exc

        fmt = (inspect_img.format or "").upper()
        if fmt not in ALLOWED_IMAGE_FORMATS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported image format '{fmt or 'UNKNOWN'}'. Allowed: JPEG, PNG, WEBP.",
            )

        width, height = inspect_img.size
        if width <= 0 or height <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Image has invalid zero dimensions.",
            )
        if width > settings.MAX_IMAGE_DIMENSION or height > settings.MAX_IMAGE_DIMENSION:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Image dimensions {width}x{height} exceed maximum "
                    f"{settings.MAX_IMAGE_DIMENSION}px per side."
                ),
            )
        if width * height > settings.MAX_IMAGE_PIXELS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Image pixel count exceeds maximum allowed limit.",
            )

        try:
            inspect_img.load()
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
            OSError,
            ValueError,
        ) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to decode uploaded image.",
            ) from exc

        return ValidatedImage(
            data=raw_bytes,
            mime_type=ALLOWED_IMAGE_FORMATS[fmt],
            image_format=fmt,
            width=width,
            height=height,
        )
    finally:
        if inspect_img is not None:
            inspect_img.close()
        buf.close()


def _validate_history(
    raw_history: Any,
    settings: Settings,
    *,
    text_key: str = "content",
    field_name: str = "context.history",
) -> list[dict[str, str]]:
    """Validate optional conversation history turns and normalize to {role, content}."""
    if not isinstance(raw_history, list):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must be a list of message objects.",
        )
    if len(raw_history) > settings.MAX_HISTORY_TURNS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} exceeds maximum of {settings.MAX_HISTORY_TURNS} turns.",
        )
    validated_history: list[dict[str, str]] = []
    for idx, item in enumerate(raw_history):
        if not isinstance(item, dict):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field_name}[{idx}] must be an object.",
            )
        extra_keys = set(item.keys()) - {"role", text_key}
        if extra_keys:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field_name}[{idx}] contains unsupported keys.",
            )
        role = item.get("role")
        content = item.get(text_key)
        if role not in {"user", "assistant"}:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field_name}[{idx}].role must be 'user' or 'assistant'.",
            )
        if not isinstance(content, str) or not content.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field_name}[{idx}].{text_key} must be a non-empty string.",
            )
        if len(content) > settings.MAX_MESSAGE_LENGTH:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"{field_name}[{idx}].{text_key} exceeds maximum length of "
                    f"{settings.MAX_MESSAGE_LENGTH} characters."
                ),
            )
        validated_history.append({"role": role, "content": content.strip()})
    return validated_history


def validate_ask_payload(payload: AskRequest, settings: Settings) -> dict[str, Any]:
    """Validate question length, serialized context size, allowlisted keys, and caps."""
    if len(payload.question) > settings.MAX_QUESTION_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Question exceeds maximum length of {settings.MAX_QUESTION_LENGTH} characters.",
        )

    try:
        serialized = json.dumps(payload.context, ensure_ascii=False, separators=(",", ":"))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Context must be JSON-serializable.",
        ) from exc

    if len(serialized.encode("utf-8")) > settings.MAX_CONTEXT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Context exceeds maximum size of {settings.MAX_CONTEXT_BYTES} bytes.",
        )

    unknown_keys = set(payload.context.keys()) - ALLOWED_CONTEXT_KEYS
    if unknown_keys:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Context contains unsupported keys.",
        )

    if "history" in payload.context and "conversation_history" in payload.context:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Context cannot include both 'history' and 'conversation_history'.",
        )

    sanitized_context: dict[str, Any] = {}
    if "language" in payload.context and payload.context["language"] is not None:
        ctx_lang = payload.context["language"]
        if not isinstance(ctx_lang, str) or ctx_lang not in SUPPORTED_LANGUAGE_CODES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="context.language must be a supported language code.",
            )
        sanitized_context["language"] = ctx_lang
    for key, max_len in _CONTEXT_STRING_LIMITS.items():
        if key in payload.context and payload.context[key] is not None:
            val = payload.context[key]
            if not isinstance(val, str):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"context.{key} must be a string.",
                )
            if len(val) > max_len:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"context.{key} exceeds maximum length of {max_len} characters.",
                )
            sanitized_context[key] = val

    for key, (max_items, max_item_len) in _CONTEXT_LIST_LIMITS.items():
        if key in payload.context and payload.context[key] is not None:
            val = payload.context[key]
            if not isinstance(val, list):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"context.{key} must be a list of strings.",
                )
            if len(val) > max_items:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"context.{key} exceeds maximum of {max_items} items.",
                )
            cleaned_items: list[str] = []
            for idx, item in enumerate(val):
                if not isinstance(item, str):
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail=f"context.{key}[{idx}] must be a string.",
                    )
                if len(item) > max_item_len:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail=(
                            f"context.{key}[{idx}] exceeds maximum length of "
                            f"{max_item_len} characters."
                        ),
                    )
                cleaned_items.append(item)
            sanitized_context[key] = cleaned_items

    if "history" in payload.context and payload.context["history"] is not None:
        sanitized_context["history"] = _validate_history(
            payload.context["history"],
            settings,
            text_key="content",
            field_name="context.history",
        )
    elif "conversation_history" in payload.context and payload.context["conversation_history"] is not None:
        sanitized_context["history"] = _validate_history(
            payload.context["conversation_history"],
            settings,
            text_key="text",
            field_name="context.conversation_history",
        )

    return sanitized_context
