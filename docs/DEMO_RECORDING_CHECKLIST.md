# Demo Recording Checklist

## Pre-Recording
- [ ] Run `.\scripts\start-demo.ps1` and verify `http://127.0.0.1:8000/health` returns `200 OK` (`ai_mode: "mock"`).
- [ ] Open `http://localhost:8081` and confirm no console/runtime errors.
- [ ] Run **Settings → Safe Demo Reset** to clear old demo scans while keeping settings clean.
- [ ] Verify no `.env` files, API keys, or `LOCAL_APP_TOKEN` values are visible in open tabs or terminals.
- [ ] Confirm browser/OS TTS audio is unmuted if recording spoken output.

## During Recording
- [ ] Keep **DEMONSTRATION MODE — SIMULATED AI RESULTS** / `MockBackendBanner` visible (never crop it out).
- [ ] Demonstrate `AccessibilityDock` (Cream ↔ Indigo Darkroom, `A+` scale).
- [ ] Demonstrate **Scan** (`classroom` and `hindi_notice`), **Results** (TTS playback + `UncertaintyCard`), and **Ask** follow-up.
- [ ] Demonstrate switching between English and Devanagari Hindi (`हिन्दी`).

## Post-Recording
- [ ] Run `.\scripts\stop-demo.ps1` to stop recorded backend/frontend PIDs cleanly.
- [ ] Review recording to confirm zero secrets or sensitive data appeared on screen.
