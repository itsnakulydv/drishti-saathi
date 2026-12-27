# AI Provider Setup (`AI_PROVIDER=mock` vs `AI_PROVIDER=antigravity_cli`)

## 1. Supported Modes (No Silent Fallback)
Drishti Saathi never uses `GEMINI_API_KEY` or `GOOGLE_API_KEY` and never silently falls back from live mode to mock mode:
- **`AI_PROVIDER=mock` (`MockProvider`) — VERIFIED**:
  - Deterministic offline responses across all 10 Ethnologue Top-10 languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`).
  - `GET /health` returns `status: "ok"`, `ai_mode: "mock"`, `model: null`.
  - `spoken_response` is clean and TTS-ready (no `[MOCK MODE]` prefix); `description` and `uncertainty` clearly disclose simulated mode.
- **`AI_PROVIDER=antigravity_cli` (`AntigravityCLIProvider`) — BLOCKED ON HOST**:
  - Targets `gemini-4-hydrogen` via the `agy` CLI using Path B (`IMAGE_PROCESSING_MODE=ocr_then_hydrogen`).
  - `Google.AntigravityCLI` (`1.6.4`) winget download stalled and is not installed on this host, so live end-to-end inference is **BLOCKED** here (requires owner terminal install + Google OAuth login) and is verified only via unit tests with mocked subprocesses.

## 2. Setting Up Live Mode on a Target Machine
1. Install `agy` and ensure it is on `PATH` (or set `AGY_CLI_PATH` in `backend/.env`).
2. Authenticate interactively by running `agy` and completing Google / Enterprise SSO sign-in.
3. Verify headless JSON output:
   ```powershell
   agy -p "Reply with JSON: {\"ok\": true}" --model gemini-4-hydrogen --output-format json
   ```
4. Install Tesseract OCR with required `.traineddata` language packs (see [OCR_SETUP_AND_VALIDATION.md](OCR_SETUP_AND_VALIDATION.md)).
5. Set `AI_PROVIDER=antigravity_cli` and `IMAGE_PROCESSING_MODE=ocr_then_hydrogen` in `backend/.env`.
6. Note: `GET /health` returning `"status": "ok"` only confirms `agy` and `tesseract` binaries/packs were found locally—it does **not** verify active `agy` login or quota.
