# Demo Runbook (Windows)

## 1. Offline / Mock Mode Demo (Guaranteed No-Quota)
Use this mode for UI integration, accessibility TTS demos, and offline presentations.

```powershell
cd n:\Hackathons\drishti-saathi\backend
$env:AI_PROVIDER = "mock"
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

Verify health:
```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```
Expected: `status: "ok"`, `ai_mode: "mock"`, `model: null`.

## 2. LAN Mobile Device Demo
When testing from a phone on the same Wi-Fi network:
1. Set a strong `LOCAL_APP_TOKEN` in `backend/.env` (startup fails closed on `0.0.0.0` without it).
2. Add the frontend origin to `CORS_ORIGINS` in `backend/.env`.
3. Open port `8000` only for the Windows Defender **Private** network profile.
4. Start the server:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
   ```
5. Note that OpenAPI `/docs` is automatically disabled when `HOST=0.0.0.0` unless `ENABLE_DOCS=true` is explicitly set.

## 3. Live Mode (`antigravity_cli` + Tesseract OCR)
Only use after installing and verifying both `agy` (authenticated) and `tesseract` (`eng` + `hin` packs):
```powershell
agy --version
tesseract --list-langs
```
Set `AI_PROVIDER=antigravity_cli` and `IMAGE_PROCESSING_MODE=ocr_then_hydrogen` in `backend/.env`, then start `uvicorn`. Check `GET /health` first; if `"status": "degraded"`, `agy` or `tesseract` (`eng+hin`) is missing.
