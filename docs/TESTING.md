# Drishti Saathi — Testing Guide

This guide covers automated verification and manual accessibility testing for the frontend app.

---

## 1. Automated Checks

From the `frontend/` directory:

```powershell
# TypeScript type-checking
npm.cmd run typecheck

# Unit tests (Jest)
npm.cmd test

# Watch mode
npm.cmd run test:watch

# Export JS bundle sanity check (Android / Web)
npx.cmd expo export --platform web
```

From the `backend/` directory:

```powershell
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\pip.exe check
```

### What unit tests cover
- Local backend auth (`src/services/localBackendAuth.ts`):
  - `expo-secure-store` on native (`Platform.OS !== 'web'`), in-memory session storage on Web
  - No token persisted to `AsyncStorage`/`localStorage` or bundled via `EXPO_PUBLIC_*`
- API client (`src/services/api.ts`):
  - `GET /health` success (including `aiMode` / `model` parsing) without sending `X-App-Token`, HTTP error, and timeout handling
  - `POST /analyze` multipart field construction (`image`, `language`), optional `X-App-Token` header, `401 AUTH_REQUIRED` mapping, JSON normalization, and malformed response errors
  - `POST /ask` JSON payload shape (`question`, `language`, `context`), optional `X-App-Token` header, error handling, and uncertainty parsing
- Localization (`src/i18n/`):
  - English (`en`) and Hindi (`hi`) dictionary key parity
- Important detail parsing & categorization (`src/utils/details.ts`):
  - Detecting dates, room numbers, prices, locations, instructions, phone numbers from strings and objects
- Demo service (`src/services/demoService.ts`):
  - Confirming every demo response sets `isDemo: true` and matches the API contract shape

---

## 2. Manual Testing Checklist

### Core Flows
1. **Home Screen**
   - Verify brand name, tagline ("See less. Understand more. Live independently."), backend status badge, EN/HI switcher, large Scan button, Voice/Ask button, and Recent Scans section.
   - Switch between English and Hindi; confirm all labels and accessibility announcements update immediately.
   - Verify Empty Recent Scans placeholder appears on first launch.

2. **Camera & Gallery Capture**
   - Deny camera permission once → verify rationale card and Retry / Open Settings buttons appear.
   - Grant camera permission → verify live preview, Shutter, Flash toggle, Flip Camera, and Gallery buttons work.
   - Capture or pick an image → verify preview displays with **Retake** and **Analyze Image** buttons.
   - Tap **Analyze Image** → verify loading state with progress label and Cancel option.

3. **Backend Unavailable / Demo Mode**
   - With backend stopped, trigger **Analyze Image** → verify clear offline error with **Retry** and **Try Demo Mode**.
   - Activate Demo Mode → verify the bold **DEMO MODE — Sample Data** banner appears on Results and Follow-up screens and in spoken output.
   - Never see fake results disguised as live AI output.

4. **AI Results Screen**
   - Verify Action Summary, Uncertainty Warnings (when present), Important Details highlights, Visual Description, and Extracted Text sections render cleanly.
   - Verify speech controls: Replay, Pause/Resume, Stop.
   - Verify Hindi results use Hindi speech (`hi-IN`).
   - Verify recent scan is saved locally (up to 10 items) and persists across app restarts.

5. **Conversational Follow-up**
   - Ask a question using quick suggestion chips and typed text.
   - Tap the Voice Input button → verify graceful Expo Go notice directing the user to system keyboard dictation (or live Web Speech API when testing on web).
   - Verify conversation maintains current scan context and speaks the AI response aloud.
   - Confirm uncertainty warnings attached to an answer are rendered visibly and announced.

6. **Settings**
   - Toggle **High-Contrast Dark** ↔ **High-Contrast Light** and verify crisp contrast on every screen.
   - Switch text size (Standard / Large / Extra Large) and verify no overlapping or clipped text.
   - Toggle Auto-read results aloud OFF/ON and adjust speech rate.
   - Tap **Check Backend Connection** to test `GET /health`.
   - Clear Recent Scans and confirm the Home screen returns to the empty placeholder.

### Accessibility / Screen Reader Testing (TalkBack & VoiceOver)
- Enable **TalkBack** (Android) or **VoiceOver** (iOS).
- Swipe through every screen linearly — confirm logical reading order.
- Verify every button, toggle, and chip has a clear `accessibilityLabel` and `accessibilityRole`.
- Confirm touch targets feel comfortably large (≥ 48dp minimum; primary actions ≥ 56–120dp).
- Confirm no state relies on color alone (every status badge, warning, and active tab pairs an icon + bold label + border/shape change).
- Confirm dynamic status updates (analysis started, result ready, speaking, error) trigger screen reader announcements.
