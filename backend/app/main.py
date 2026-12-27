"""FastAPI application entrypoint for Drishti Saathi backend."""

from __future__ import annotations

import json
import logging
import re
import shutil
import uuid
from contextlib import asynccontextmanager
from typing import Any

import pytesseract
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image
from pytesseract import TesseractError, TesseractNotFoundError
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.auth import OIDCVerifier, extract_bearer_token
from app.config import Settings, get_settings
from app.languages import list_language_specs
from app.providers.antigravity_cli_provider import AntigravityCLIProvider
from app.providers.base import (
    ProviderAuthError,
    ProviderError,
    ProviderModelError,
    ProviderRateLimitError,
    ProviderTimeoutError,
    ProviderUnavailableError,
    VisionProvider,
)
from app.providers.gemini_byok_provider import GeminiBYOKProvider
from app.providers.mock_provider import MockProvider
from app.schemas import (
    AnalyzeResponse,
    AskRequest,
    AskResponse,
    ErrorResponse,
    HealthResponse,
    Language,
    LanguageOption,
    LanguagesResponse,
    ProviderTestRequest,
    ProviderTestResponse,
)
from app.security import (
    DEFAULT_AUTH_FAILURE_LIMIT_PER_MINUTE,
    DEFAULT_HEALTH_LIMIT_PER_MINUTE,
    SlidingWindowRateLimiter,
    constant_time_token_equals,
    get_client_host,
    get_scope_client_host,
    verify_local_app_access,
)
from app.services.accessibility import AccessibilityService
from app.services.ocr import TesseractOCRService
from app.validators import validate_ask_payload, validate_image_upload

logger = logging.getLogger(__name__)

_ANALYZE_MULTIPART_OVERHEAD_BYTES = 1024 * 1024  # 1 MB multipart boundary/field overhead
_ASK_MIN_BODY_LIMIT_BYTES = 64 * 1024  # 64 KB ceiling for /ask JSON payloads
_SAFE_MODEL_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")
_DEFAULT_BYOK_GEMINI_MODEL = "gemini-3.8-flash"


class _PayloadTooLargeError(Exception):
    """Internal signal raised when streamed request bytes exceed the boundary limit."""


class RequestBoundaryMiddleware:
    """Pure ASGI middleware enforcing auth and body size limits before FastAPI parsing."""

    def __init__(
        self,
        app: ASGIApp,
        settings: Settings,
        auth_failure_limiter: SlidingWindowRateLimiter,
        oidc_verifier: OIDCVerifier | None = None,
    ) -> None:
        self.app = app
        self.settings = settings
        self.auth_failure_limiter = auth_failure_limiter
        self.oidc_verifier = oidc_verifier or OIDCVerifier(settings)
        self._analyze_max_bytes = (
            settings.max_image_bytes + _ANALYZE_MULTIPART_OVERHEAD_BYTES
        )
        self._ask_max_bytes = max(
            _ASK_MIN_BODY_LIMIT_BYTES,
            settings.MAX_CONTEXT_BYTES + 32_768,
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = str(scope.get("method", "GET")).upper()
        if method == "OPTIONS":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        if path not in {"/analyze", "/ask", "/ai/provider/test"}:
            await self.app(scope, receive, send)
            return

        if self.settings.AUTH_MODE == "oidc_jwt":
            auth_raw = self._extract_header(scope, b"authorization")
            auth_header = auth_raw.decode("utf-8", errors="replace")
            client_host = get_scope_client_host(scope)
            try:
                bearer_token = extract_bearer_token(auth_header)
                self.oidc_verifier.verify_token(bearer_token)
            except HTTPException as exc:
                if exc.status_code == status.HTTP_401_UNAUTHORIZED:
                    try:
                        self.auth_failure_limiter.check(client_host)
                    except HTTPException as rate_exc:
                        await self._send_error(
                            send,
                            rate_exc.status_code,
                            "Request error",
                            str(rate_exc.detail),
                        )
                        return
                await self._send_error(send, exc.status_code, "Request error", str(exc.detail))
                return
        elif self.settings.LOCAL_APP_TOKEN:
            token_bytes = self._extract_header(scope, b"x-app-token")
            if not constant_time_token_equals(token_bytes, self.settings.LOCAL_APP_TOKEN):
                client_host = get_scope_client_host(scope)
                try:
                    self.auth_failure_limiter.check(client_host)
                except HTTPException as exc:
                    await self._send_error(send, exc.status_code, "Request error", str(exc.detail))
                    return
                await self._send_error(
                    send,
                    status.HTTP_401_UNAUTHORIZED,
                    "Request error",
                    "Missing or invalid X-App-Token header.",
                )
                return

        max_body_bytes = self._analyze_max_bytes if path == "/analyze" else self._ask_max_bytes

        content_length_raw = self._extract_header(scope, b"content-length")
        if content_length_raw:
            try:
                content_length = int(content_length_raw.decode("ascii"))
            except (UnicodeDecodeError, ValueError):
                await self._send_error(
                    send,
                    status.HTTP_400_BAD_REQUEST,
                    "Request error",
                    "Invalid Content-Length header.",
                )
                return
            if content_length < 0:
                await self._send_error(
                    send,
                    status.HTTP_400_BAD_REQUEST,
                    "Request error",
                    "Invalid Content-Length header.",
                )
                return
            if content_length > max_body_bytes:
                await self._send_error(
                    send,
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    "Request error",
                    f"Request body exceeds maximum allowed size of {max_body_bytes} bytes.",
                )
                return

        bytes_received = 0
        response_started = False

        async def bounded_receive() -> Message:
            nonlocal bytes_received
            message = await receive()
            if message["type"] == "http.request":
                bytes_received += len(message.get("body", b""))
                if bytes_received > max_body_bytes:
                    raise _PayloadTooLargeError()
            return message

        async def tracked_send(message: Message) -> None:
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, bounded_receive, tracked_send)
        except _PayloadTooLargeError:
            if not response_started:
                await self._send_error(
                    send,
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    "Request error",
                    f"Request body exceeds maximum allowed size of {max_body_bytes} bytes.",
                )

    @staticmethod
    def _extract_header(scope: Scope, target_name: bytes) -> bytes:
        for name, value in scope.get("headers", []):
            if name.lower() == target_name:
                return bytes(value)
        return b""

    @staticmethod
    async def _send_error(send: Send, status_code: int, error: str, detail: str) -> None:
        payload = ErrorResponse(success=False, error=error, detail=detail).model_dump()
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        await send(
            {
                "type": "http.response.start",
                "status": status_code,
                "headers": [
                    (b"content-type", b"application/json; charset=utf-8"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})


def build_provider(settings: Settings) -> VisionProvider:
    """Instantiate the explicitly configured AI provider without silent fallback."""
    if settings.AI_PROVIDER == "mock":
        return MockProvider()
    ocr_service = TesseractOCRService(settings)
    return AntigravityCLIProvider(settings=settings, ocr_service=ocr_service)


def create_app(
    settings: Settings | None = None,
    provider: VisionProvider | None = None,
) -> FastAPI:
    """Create and configure the Drishti Saathi FastAPI application."""
    cfg = settings or get_settings()
    logging.basicConfig(
        level=getattr(logging, cfg.LOG_LEVEL, logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    Image.MAX_IMAGE_PIXELS = cfg.MAX_IMAGE_PIXELS

    active_provider = provider or build_provider(cfg)
    ocr_service = getattr(active_provider, "_ocr", None) or TesseractOCRService(cfg)
    service = AccessibilityService(active_provider)
    limiter = SlidingWindowRateLimiter(cfg.RATE_LIMIT_PER_MINUTE)
    auth_failure_limiter = SlidingWindowRateLimiter(DEFAULT_AUTH_FAILURE_LIMIT_PER_MINUTE)
    health_limiter = SlidingWindowRateLimiter(
        max(cfg.RATE_LIMIT_PER_MINUTE * 3, DEFAULT_HEALTH_LIMIT_PER_MINUTE)
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        Image.MAX_IMAGE_PIXELS = cfg.MAX_IMAGE_PIXELS
        app.state.settings = cfg
        app.state.service = service
        app.state.ocr_service = ocr_service
        app.state.limiter = limiter
        app.state.auth_failure_limiter = auth_failure_limiter
        app.state.health_limiter = health_limiter
        yield

    docs_url = "/docs" if cfg.docs_enabled else None
    redoc_url = "/redoc" if cfg.docs_enabled else None
    openapi_url = "/openapi.json" if cfg.docs_enabled else None

    application = FastAPI(
        title="Drishti Saathi Backend",
        description=(
            "Visual accessibility assistant backend ('See less. Understand more. "
            "Live independently.') supporting English, Mandarin Chinese, Hindi, "
            "Spanish, Standard Arabic, French, Bengali, Portuguese, Indonesian, and Urdu."
        ),
        version=cfg.version,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
        lifespan=lifespan,
    )

    # RequestBoundaryMiddleware runs inside CORSMiddleware (so 401/413 responses
    # still receive CORS headers) and before FastAPI multipart/JSON parsing.
    application.add_middleware(
        RequestBoundaryMiddleware,
        settings=cfg,
        auth_failure_limiter=auth_failure_limiter,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=[
            "Content-Type",
            "X-App-Token",
            "Authorization",
            "X-AI-Provider",
            "X-AI-Provider-Key",
            "X-AI-Model",
        ],
    )

    @application.exception_handler(ProviderError)
    async def handle_provider_error(_: Request, exc: ProviderError) -> JSONResponse:
        payload = ErrorResponse(
            success=False,
            error="AI provider error",
            detail=str(exc),
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @application.exception_handler(HTTPException)
    async def handle_http_exception(_: Request, exc: HTTPException) -> JSONResponse:
        payload = ErrorResponse(
            success=False,
            error="Request error",
            detail=str(exc.detail),
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @application.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        sanitized_errors: list[dict[str, Any]] = [
            {"loc": list(err.get("loc", ())), "msg": str(err.get("msg", "Invalid value"))}
            for err in exc.errors()
        ]
        payload = ErrorResponse(
            success=False,
            error="Validation error",
            detail=json.dumps(sanitized_errors, ensure_ascii=False),
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=payload.model_dump(),
        )

    @application.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, _: Exception) -> JSONResponse:
        correlation_id = uuid.uuid4().hex[:12]
        logger.exception(
            "Unhandled server error [correlation_id=%s path=%s]",
            correlation_id,
            request.url.path,
        )
        payload = ErrorResponse(
            success=False,
            error="Internal server error",
            detail=f"An unexpected error occurred while processing the request (ref: {correlation_id}).",
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=payload.model_dump(),
        )

    @application.get("/health", response_model=HealthResponse)
    async def health(request: Request) -> HealthResponse:
        health_rate_limiter: SlidingWindowRateLimiter = request.app.state.health_limiter
        health_rate_limiter.check(get_client_host(request))
        svc: AccessibilityService = request.app.state.service
        app_cfg: Settings = request.app.state.settings
        health_info = svc.get_health()
        return HealthResponse(
            status=health_info.status,
            service=app_cfg.service_name,
            ai_mode=health_info.ai_mode,
            model=health_info.model,
            version=app_cfg.version,
        )

    @application.get("/languages", response_model=LanguagesResponse)
    async def languages(request: Request) -> LanguagesResponse:
        health_rate_limiter: SlidingWindowRateLimiter = request.app.state.health_limiter
        health_rate_limiter.check(get_client_host(request))
        app_cfg: Settings = request.app.state.settings
        ocr_svc = request.app.state.ocr_service
        installed_packs = _get_installed_ocr_languages(ocr_svc, app_cfg)
        options = [
            LanguageOption(
                code=spec.code,
                name=spec.name,
                native_name=spec.native_name,
                rank=spec.rank,
                locale=spec.locale,
                script=spec.script,
                direction=spec.direction,
                tts_locale=spec.tts_locale,
                ocr_available=spec.ocr_code in installed_packs,
            )
            for spec in list_language_specs()
        ]
        return LanguagesResponse(languages=options)

    @application.post("/analyze", response_model=AnalyzeResponse)
    async def analyze(
        request: Request,
        image: UploadFile = File(...),
        language: Language = Form("en"),
    ) -> AnalyzeResponse:
        app_cfg: Settings = request.app.state.settings
        svc: AccessibilityService = request.app.state.service
        rate_limiter: SlidingWindowRateLimiter = request.app.state.limiter
        auth_limiter: SlidingWindowRateLimiter = request.app.state.auth_failure_limiter

        if app_cfg.AUTH_MODE == "dev_local_token":
            verify_local_app_access(request, app_cfg, rate_limiter, auth_limiter)
        else:
            rate_limiter.check(get_client_host(request))
        active_svc = _resolve_request_service(request, app_cfg, svc)
        validated_image = await validate_image_upload(image, app_cfg)
        return await active_svc.analyze(image=validated_image, language=language)

    @application.post("/ask", response_model=AskResponse)
    async def ask(request: Request, payload: AskRequest) -> AskResponse:
        app_cfg: Settings = request.app.state.settings
        svc: AccessibilityService = request.app.state.service
        rate_limiter: SlidingWindowRateLimiter = request.app.state.limiter
        auth_limiter: SlidingWindowRateLimiter = request.app.state.auth_failure_limiter

        if app_cfg.AUTH_MODE == "dev_local_token":
            verify_local_app_access(request, app_cfg, rate_limiter, auth_limiter)
        else:
            rate_limiter.check(get_client_host(request))
        active_svc = _resolve_request_service(request, app_cfg, svc)
        sanitized_context = validate_ask_payload(payload, app_cfg)
        return await active_svc.ask(
            question=payload.question,
            context=sanitized_context,
            language=payload.language,
        )

    @application.post("/ai/provider/test", response_model=ProviderTestResponse)
    async def test_ai_provider(
        request: Request,
        payload: ProviderTestRequest | None = None,
    ) -> ProviderTestResponse:
        app_cfg: Settings = request.app.state.settings
        rate_limiter: SlidingWindowRateLimiter = request.app.state.limiter
        auth_limiter: SlidingWindowRateLimiter = request.app.state.auth_failure_limiter

        if app_cfg.AUTH_MODE == "dev_local_token":
            verify_local_app_access(request, app_cfg, rate_limiter, auth_limiter)
        else:
            rate_limiter.check(get_client_host(request))

        _enforce_byok_transport(request, app_cfg)
        req_payload = payload or ProviderTestRequest()
        api_key = _validate_byok_api_key(request.headers.get("X-AI-Provider-Key"))
        raw_model = req_payload.model if req_payload.model is not None else request.headers.get("X-AI-Model")
        model = _validate_byok_model(raw_model)

        byok_provider = GeminiBYOKProvider(
            api_key=api_key,
            model=model,
            timeout_seconds=app_cfg.AI_TIMEOUT_SECONDS,
        )
        try:
            result = await byok_provider.validate_connection()
        except ProviderAuthError:
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="invalid_api_key",
                configured_model=model,
                supported_models=[],
                diagnostic_code="invalid_api_key",
                message="Google Gemini rejected the API key.",
            )
        except ProviderRateLimitError:
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="rate_limited",
                configured_model=model,
                supported_models=[],
                diagnostic_code="rate_limited",
                message="Google Gemini rate limit or quota exceeded for this key.",
            )
        except ProviderModelError:
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="unsupported_model",
                configured_model=model,
                supported_models=[],
                diagnostic_code="unsupported_model",
                message="The requested Gemini model is not supported.",
            )
        except ProviderUnavailableError:
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="provider_unavailable",
                configured_model=model,
                supported_models=[],
                diagnostic_code="provider_unavailable",
                message="Google Gemini API is currently unreachable.",
            )
        except (ProviderTimeoutError, ProviderError):
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="connection_failed",
                configured_model=model,
                supported_models=[],
                diagnostic_code="connection_failed",
                message="Connection test to Google Gemini failed.",
            )

        if not result.get("connected"):
            return ProviderTestResponse(
                success=False,
                provider=req_payload.provider,
                status="unsupported_model",
                configured_model=str(result.get("configured_model", model)),
                supported_models=list(result.get("supported_models", [])),
                diagnostic_code=str(result.get("diagnostic_code", "unsupported_model")),
                message="Configured model is not available for generateContent with this API key.",
            )

        return ProviderTestResponse(
            success=True,
            provider=req_payload.provider,
            status="connected",
            configured_model=str(result.get("configured_model", model)),
            supported_models=list(result.get("supported_models", [])),
            diagnostic_code="connected",
            message="Connected to Google Gemini.",
        )

    return application


def _enforce_byok_transport(request: Request, settings: Settings) -> None:
    """Require HTTPS when BYOK API keys are sent to non-loopback hosts."""
    if not settings.REQUIRE_HTTPS_FOR_BYOK_NON_LOOPBACK:
        return
    if request.url.scheme.lower() == "https":
        return
    hostname = (request.url.hostname or "").strip().lower()
    is_loopback_url = hostname in {"127.0.0.1", "localhost", "::1"} or (
        hostname == "testserver" and settings.is_loopback_host
    )
    if not is_loopback_url:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HTTPS is required when sending BYOK API keys to non-loopback hosts.",
        )


def _validate_byok_api_key(raw_key: str | None) -> str:
    """Validate BYOK API key format without ever echoing it in errors."""
    if raw_key is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-AI-Provider-Key header.",
        )
    cleaned = raw_key.strip()
    if len(cleaned) < 10 or any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in cleaned):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid X-AI-Provider-Key format.",
        )
    return cleaned


def _validate_byok_model(raw_model: str | None) -> str:
    """Validate optional BYOK model identifier against safe character rules."""
    if raw_model is None or not raw_model.strip():
        return _DEFAULT_BYOK_GEMINI_MODEL
    cleaned = raw_model.strip()
    if not _SAFE_MODEL_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid X-AI-Model identifier.",
        )
    return cleaned


def _resolve_request_service(
    request: Request,
    settings: Settings,
    default_service: AccessibilityService,
) -> AccessibilityService:
    """Return a request-scoped BYOK service when BYOK headers are sent, else default_service."""
    raw_key = request.headers.get("X-AI-Provider-Key")
    raw_provider = request.headers.get("X-AI-Provider")
    if raw_key is None and raw_provider is None:
        return default_service

    _enforce_byok_transport(request, settings)
    provider_name = (raw_provider or "google_gemini").strip()
    if provider_name not in {"google_gemini"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported X-AI-Provider value.",
        )

    api_key = _validate_byok_api_key(raw_key)
    model = _validate_byok_model(request.headers.get("X-AI-Model"))
    byok_provider = GeminiBYOKProvider(
        api_key=api_key,
        model=model,
        timeout_seconds=settings.AI_TIMEOUT_SECONDS,
    )
    return AccessibilityService(byok_provider)


def _get_installed_ocr_languages(ocr_service: Any, settings: Settings) -> set[str]:
    """Return installed Tesseract language packs without exposing paths or env details."""
    if ocr_service is not None and hasattr(ocr_service, "get_installed_languages"):
        try:
            return set(ocr_service.get_installed_languages())
        except Exception:
            return set()

    target = settings.TESSERACT_CMD.strip() or "tesseract"
    if shutil.which(target) is None:
        return set()
    try:
        return set(pytesseract.get_languages())
    except (TesseractNotFoundError, TesseractError, OSError, RuntimeError):
        return set()


app = create_app()
