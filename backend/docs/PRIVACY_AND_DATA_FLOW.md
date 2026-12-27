# Privacy & Data Flow

## 1. Stateless Request Lifecycle
Drishti Saathi's backend is **stateless** and has **no database**:
1. **`POST /analyze`**:
   - The uploaded image is read in bounded `256 KB` chunks in memory (`validate_image_upload`).
   - Pillow decodes and verifies the image in memory via `BytesIO`, which is closed in a `finally` block.
   - In Path B (`ocr_then_hydrogen`), `TesseractOCRService` extracts text in memory (with EXIF orientation applied via `ImageOps.exif_transpose`), and `AntigravityCLIProvider` clears `image.data = b""` immediately after OCR completes.
   - Only the extracted OCR text (wrapped in nonce-tagged `<UNTRUSTED_OCR_DATA_...>` delimiters) is sent to `agy` for structured JSON reasoning.
2. **`POST /ask`**:
   - The frontend supplies the prior `/analyze` fields and optional `history` (up to 10 turns) in `context`.
   - The backend validates the allowlisted keys, wraps them in `<UNTRUSTED_CLIENT_CONTEXT_JSON_...>` delimiters, and returns the answer without storing any session state.

## 2. Temporary Storage & CLI Persistence Caveats
- **Application Code**: Never writes uploaded images or `/ask` context to disk and excludes request payloads from application logs.
- **Framework Upload Spooling**: Starlette's `UploadFile` uses `SpooledTemporaryFile`, which may temporarily spool multipart uploads larger than `1 MB` to the OS temp directory during parsing; `file.close()` is always called in `finally`.
- **Antigravity CLI (`agy`)**: Runs inside an isolated `tempfile.TemporaryDirectory(prefix="ds_agy_")` working directory per invocation. However, `agy` itself may persist local session records under `~/.gemini/antigravity/`. Use synthetic, non-sensitive test images during development and demos.
