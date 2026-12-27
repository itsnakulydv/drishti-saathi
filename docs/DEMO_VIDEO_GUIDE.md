# Demo Video Guide

## 1. Purpose & Honest Framing
This guide prepares a clean, 90–120 second demonstration of **Drishti Saathi** using the **Bauhaus Gallery** web/mobile UI and `AI_PROVIDER=mock` / `Demo Mode` (**DEMONSTRATION MODE — SIMULATED AI RESULTS**).
- Never disguise simulated/mock results as live Gemini Hydrogen or live Tesseract OCR output.
- Never show `.env`, `LOCAL_APP_TOKEN`, `X-App-Token`, or any BYOK API key on screen.

## 2. Launching the Demo Environment (Windows PowerShell 5.1)
From the repository root:
```powershell
.\scripts\start-demo.ps1
```
This starts:
- Backend (`uvicorn` on `127.0.0.1:8000`, `AI_PROVIDER=mock`), verified at `http://127.0.0.1:8000/health`.
- Expo Web (`http://localhost:8081`).

When finished recording:
```powershell
.\scripts\stop-demo.ps1
```

## 3. Recommended Screen Recording Setup
- **Desktop / Web**: Record `http://localhost:8081` at `1280x800` (100% browser zoom) and optionally a `390x844` mobile viewport to showcase responsive Bauhaus layout + `AccessibilityDock`.
- **Audio**: Enable system audio if demonstrating `expo-speech` / Web Speech TTS playback, and keep microphone narration clear.
- **Clean State**: Before recording, use **Settings → Safe Demo Reset** to clear prior temporary demo scans without touching any saved keys.
