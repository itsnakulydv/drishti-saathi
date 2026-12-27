# Drishti Saathi — API Integration Documentation

This document describes how the React Native (Expo) frontend integrates with the backend API.

> **Important:** The frontend does **not** store or transmit any AI provider API keys. All backend communication uses a configurable base URL from environment variables.

---

## Configuration

Copy `frontend/.env.example` to `frontend/.env` and set:

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:8000
EXPO_PUBLIC_API_TIMEOUT_MS=25000
EXPO_PUBLIC_ENABLE_DEMO_FALLBACK=true
```

### Connecting a physical device (Expo Go)

On a phone running Expo Go, `localhost` refers to the phone itself, **not** your computer. Use your computer's LAN IP address or a tunnel URL instead:

- Same Wi-Fi network: `http://192.168.1.X:8000` (or run `.\scripts\dev.ps1 -Lan`)
- Android Emulator: `http://10.0.2.2:8000`
- iOS Simulator: `http://localhost:8000`
- HTTPS tunnel (ngrok / cloudflared): `https://<your-tunnel-url>`

Restart the Expo dev server (`npx.cmd expo start -c`) after changing `.env`.

### Local Backend Access Token (`X-App-Token`, Dev-Only)

When the backend binds to `0.0.0.0` for LAN testing, `LOCAL_APP_TOKEN` is required (`401` otherwise):
- Generate a 64-char hex token (32 bytes entropy) in a separate terminal:
  `python -c "import secrets; print(secrets.token_hex(32))"`
- Run `.\scripts\dev.ps1 -Lan` and paste the token at the `Read-Host -AsSecureString` prompt. The launcher passes `LOCAL_APP_TOKEN` only to the backend process, clears it before launching Expo, and configures exact Expo Web LAN CORS (`http://<LAN_IP>:8081`).
- Enter the same token in the app under **Settings → Local Backend Access Token** (`Save` / `Clear`, rendered in `__DEV__` builds only).
- Stored in `expo-secure-store` on iOS/Android, or in-memory session storage only on Web (never `AsyncStorage`, `localStorage`, or `EXPO_PUBLIC_*`).
- `GET /health` never sends `X-App-Token`; `POST /analyze` and `POST /ask` attach `X-App-Token` only when a token is saved.
- HTTP `401` raises `ApiError('AUTH_REQUIRED', ..., 401)` directing the user to Settings.

---

## Endpoints

### 1. Health Check — `GET /health`

Used by the Home Screen status indicator and Settings screen connectivity check.

- **Timeout:** `5000 ms`
- **Expected response:** HTTP `200 OK` (`{ "status": "ok" | "degraded", "ai_mode": "mock" | "antigravity_cli", "model": string | null, "version": string }`)
- **Mock-Mode Disclosure:** When `ai_mode === "mock"`, results and follow-up screens display an unmistakable **Simulated / Mock Backend** warning banner while keeping `spoken_response` clean for TTS.

The frontend displays:
- **Online** when HTTP 2xx is returned
- **Offline** when the request fails or times out
- **Demo Mode** when Demo Mode is explicitly enabled by the user

---

### 2. Analyze Image — `POST /analyze`

Uploads a captured or gallery-selected image for AI visual accessibility analysis.

- **Content-Type:** `multipart/form-data`
- **Form fields:**
  - `image`: Image file (`uri`, `name`, `type` on native; `Blob`/`File` on web)
  - `language`: `"en"` or `"hi"` in the frontend UI (the backend API accepts all 10 Ethnologue Top-10 languages; see `backend/docs/MULTILINGUAL_SUPPORT.md`)

- **Expected JSON response:**

```json
{
  "success": true,
  "language": "en",
  "description": "A printed clinic appointment slip on a white table.",
  "extracted_text": "City Clinic\nDate: 15 Jan 2027\nRoom: 204\nFee: Rs. 300",
  "important_details": [
    "Date: 15 Jan 2027",
    "Room: 204",
    "Fee: Rs. 300"
  ],
  "action_summary": "Visit Room 204 at City Clinic on 15 Jan 2027. Carry Rs. 300 for the consultation fee.",
  "spoken_response": "This is a clinic appointment slip for City Clinic. Your appointment is on 15 January 2027 in Room 204. The fee is 300 rupees.",
  "uncertainty": [
    "The doctor's signature at the bottom is partially blurry."
  ]
}
```

#### Flexible `important_details` handling

While the contract defines `important_details` as an array (`[]`), the frontend safely normalizes:
- Strings (e.g. `"Room: 204"`) — automatically detects categories like Date, Room, Price, Location, Instruction, Phone, Time
- Structured objects (e.g. `{ "label": "Room", "value": "204", "category": "room" }`)

#### Safety & Error Handling

- If `success` is `false`, or the HTTP status is non-2xx, or the JSON cannot be parsed, the frontend displays a clear, accessible error message with **Retry** and an optional **Try Demo Mode** button.
- The frontend **never** silently substitutes fake AI responses when the backend fails.
- The frontend **never** claims an environment is safe based on an image.

---

### 3. Conversational Follow-up — `POST /ask`

Asks a follow-up question about the currently scanned image.

- **Content-Type:** `application/json`
- **Request body:**

```json
{
  "question": "What room number do I need to go to?",
  "language": "en",
  "context": {
    "description": "...",
    "extracted_text": "...",
    "important_details": [],
    "action_summary": "...",
    "uncertainty": [],
    "language": "en",
    "conversation_history": [
      { "role": "user", "text": "..." },
      { "role": "assistant", "text": "..." }
    ]
  }
}
```

- **Expected JSON response:**

```json
{
  "success": true,
  "answer": "According to the slip, you should go to Room 204.",
  "spoken_response": "According to the slip, you should go to Room 204.",
  "uncertainty": []
}
```

---

## Demo Mode (Development Only)

When the backend is unreachable or when the user enables **Demo Mode** in Settings:
- Sample responses are served from `frontend/src/services/demoService.ts`.
- Every screen displaying demo content shows a **prominent, high-contrast "DEMO MODE — Sample Data" banner** with an icon and text (not color alone).
- Spoken output is prefixed with a clear notice that the result is sample data, not live AI analysis.
- Demo mode records are flagged with `isDemo: true` in local recent scan history.
