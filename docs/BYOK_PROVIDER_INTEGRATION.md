# BYOK Provider Integration (`GeminiBYOKProvider`)

## 1. Backend Provider (`backend/app/providers/gemini_byok_provider.py`)
`GeminiBYOKProvider(api_key, model="gemini-3.8-flash", timeout_seconds=30)` implements `VisionProvider` using `httpx.AsyncClient`:
- **`validate_connection()`**: Calls `GET /v1beta/models` with `x-goog-api-key`, filters `generateContent`-capable models, checks whether the requested `model` is supported, and returns `{ connected, provider, configured_model, supported_models, diagnostic_code }`.
- **`analyze_image(image, language)`**: Base64-encodes `image.data` (immediately clearing `image.data = b""` in `finally`), sends multimodal `inline_data` + `build_vision_analyze_prompt(language)` with `responseMimeType: "application/json"` and `responseJsonSchema`, and validates against `ModelAnalyzePayload`.
- **`answer_question(question, context, language)`**: Sends `build_ask_prompt(question, context, language)` and validates against `ModelAskPayload`.

## 2. Connection Test Endpoint (`POST /ai/provider/test`)
Protected by `RequestBoundaryMiddleware`, `verify_local_app_access`, and non-loopback HTTPS enforcement:
- Reads `X-AI-Provider-Key` header and `ProviderTestRequest` (`{ provider, model }`).
- Returns `ProviderTestResponse` with `status` in `{"connected", "invalid_api_key", "quota_exceeded", "rate_limited", "provider_unavailable", "unsupported_model", "connection_failed"}`.

## 3. HTTP Error Mapping
- `401` / `403` from Gemini → `ProviderAuthError` (`401`)
- `429` from Gemini → `ProviderRateLimitError` (`429`)
- `400` / `404` model errors → `ProviderModelError` (`400`)
- Timeouts → `ProviderTimeoutError` (`504`)
- Network errors → `ProviderUnavailableError` (`503`)
- Invalid JSON / schema mismatch → `ProviderResponseError` (`502`)
