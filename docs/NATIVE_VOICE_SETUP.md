# Native Voice Setup (TTS & Speech-to-Text)

## 1. Text-to-Speech (`frontend/src/services/speech.ts`)
- Uses `expo-speech` on iOS/Android and Web Speech synthesis on web, mapped to each language's `ttsLocale` (`en-US`, `zh-CN`, `hi-IN`, `es-419`, `ar`, `fr-FR`, `bn-BD`, `pt-BR`, `id-ID`, `ur-PK`).
- `isLanguageVoiceAvailable(language)` checks `Speech.getAvailableVoicesAsync()` on native and `window.speechSynthesis.getVoices()` on web, returning `false` when voices are loaded and none match, or `true` as a safe fallback when the platform voice list is empty before initialization.

## 2. Speech-to-Text (`frontend/src/services/voiceInput.ts`)
- **Web**: Uses browser `SpeechRecognition` / `webkitSpeechRecognition` when supported; otherwise reports `{ available: false, reason: 'UNSUPPORTED' }`.
- **Native (iOS / Android)**: `expo-speech-recognition` (`58.2.0`, MIT) is installed in `frontend/package.json` and configured in `frontend/app.json` (`microphonePermission`, `speechRecognitionPermission`).
  - In a **custom Expo Dev Client or standalone native build**, `ExpoSpeechRecognitionModule` is linked, so `getAvailability()` returns `{ available: true }`, `start()` calls `requestPermissionsAsync()` and streams `'result'`, `'error'`, and `'end'` events, and `stop()`/`cancel()` (`abort()`) clean up listeners. (**Status: Unit-tested with mocked module; `NOT TESTED` on a physical device.**)
  - In **stock Expo Go**, the native module is not linked in the binary, so `getAvailability()` honestly returns `{ available: false, reason: 'REQUIRES_DEV_CLIENT' }`.
- **`ask.tsx` Behavior**: Hides the microphone button when unavailable (`REQUIRES_DEV_CLIENT` / `UNSUPPORTED`), guides the user to text/keyboard dictation (`t.ask.voiceFallbackNotice`), and suppresses `'ABORTED'` error banners on cancel.

## 3. Running Native Microphone STT on a Physical Device
1. Build a custom Expo Development Client (`npx expo prebuild` / `eas build --profile development`) instead of stock Expo Go (required because `adb` / Android SDK are not present on this host).
