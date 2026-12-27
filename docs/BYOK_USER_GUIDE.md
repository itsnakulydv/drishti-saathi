# BYOK (Bring Your Own Key) User Guide

Drishti Saathi lets you optionally connect your own **Google Gemini** API key in **Settings → AI Provider & API Key** so image analysis (`POST /analyze`) and follow-up Q&A (`POST /ask`) use your personal Gemini quota directly.

## 1. Configuring Your Key
1. Open **Settings** in the Drishti Saathi app and scroll to **AI Provider & API Key**.
2. Select **Google Gemini** and choose a model (default: `gemini-3.8-flash`).
3. Paste your API key into the masked input field (use the **Show / Hide** toggle if needed).
4. Tap **Test Connection** to verify your key and model via `POST /ai/provider/test`.
5. Tap **Save Key** (or **Replace Key** / **Remove Key** later). Saved keys are **never** redisplayed in the UI.

## 2. Storage & Platform Behavior
- **iOS & Android**: Stored encrypted on-device in `expo-secure-store` (never `AsyncStorage`).
- **Web Browser**: Held in **in-memory session state only**—refreshing or closing the browser tab clears the key so it is never written to `localStorage` or `sessionStorage`.

## 3. Billing, Quota & No-Fallback Guarantee
- Requests sent with your BYOK key consume your own Google Gemini API quota and billing plan.
- If your BYOK key is invalid (`401`), rate-limited (`429`), or fails (`502`/`504`), the backend returns an explicit error and **never** silently falls back to `MockProvider` or another account.
