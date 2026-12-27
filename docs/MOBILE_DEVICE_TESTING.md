# Mobile Device Testing Guide (Expo Go & LAN)

## 1. Status
- **Web Metro Bundle & Unit Tests**: **VERIFIED** (`npx.cmd expo export --platform web` exported 963 modules; `8/8` Jest suites, `56/56` tests passing).
- **Physical Android / iOS Device Testing**: **NOT TESTED** (`adb`, Android SDK, and physical devices are not present on this host; `expo-speech-recognition` `58.2.0` is wired for custom dev-client/standalone builds).

## 2. Launching Backend + Expo for LAN Device Testing
From the repository root in Windows PowerShell 5.1:
```powershell
.\scripts\dev.ps1 -Lan
```
`scripts/dev.ps1 -Lan`:
- Detects your active private LAN IPv4 address (excluding loopback, APIPA, and virtual/VPN adapters).
- Starts the FastAPI backend bound to `0.0.0.0:8000` in explicit `AI_PROVIDER=mock` mode with an ephemeral 32-byte `LOCAL_APP_TOKEN` in backend process memory.
- Launches Expo (`npx.cmd expo start -c`) with `EXPO_PUBLIC_API_BASE_URL=http://<LAN_IP>:8000`.

## 3. Configuring `X-App-Token` on Mobile
- Because `0.0.0.0` requires `LOCAL_APP_TOKEN`, unauthenticated `/analyze` and `/ask` calls return HTTP `401` (`AUTH_REQUIRED`).
- For repeatable phone testing, set a known `LOCAL_APP_TOKEN` in `backend/.env`, start `uvicorn` on `0.0.0.0:8000`, and enter the token in the app under **Settings → Local Backend Access Token** (stored in `expo-secure-store` on iOS/Android).
- Ensure Windows Defender Firewall permits inbound TCP `8000` on your **Private** network profile only.

## 4. On-Device Smoke Checklist
1. Verify `StatusBadge` shows `Online` (and `MockBackendBanner` appears if `ai_mode === "mock"`).
2. Capture a photo in `scan.tsx` (camera `quality: 0.8`) and confirm `results.tsx` renders and speaks in the selected language.
3. Ask a follow-up question in `ask.tsx` and confirm `POST /ask` succeeds.
