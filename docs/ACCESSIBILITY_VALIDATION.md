# Accessibility Validation

## 1. Bauhaus Gallery Design System & Low-Vision Controls (`VERIFIED` in code & unit tests)
- **Palettes**:
  - **Gallery Cream** (default): `#FAF4E8` background, `#F2E9D8` surface, `#181512` ink/borders, `1.5px–2px` borders, hard offset shadows.
  - **Indigo Darkroom** (high contrast): `#101226` background, `#1A1D3A` surface, `#FAF4E8` ink, `#E8A317` Saffron Marigold focus ring.
- **Typography Scaling**: `scaledFont` supports `standard` (`1.0x`), `large` (`1.2x`), `extraLarge` (`1.4x`), and `maximum` (`1.65x`).
- **Touch Targets**: `DOCK_TOUCH_TARGET = 48` dp, `MIN_TOUCH_TARGET = 52` dp, `PRIMARY_SCAN_HEIGHT = 128` dp.
- **Persistent `AccessibilityDock`**: Provides >=48dp controls for Invert Cream ↔ Darkroom, Type Scale (`A-`/`A`/`A+`), Motion Full ↔ Reduced, Blueprint Grid toggle, and Speak active summary.
- **Reduced Motion**: `AppContext` respects `AccessibilityInfo.isReduceMotionEnabled()` and auto-pauses `HeroStage3D` auto-orbit.

## 2. Multilingual, RTL & Speech Availability
- **10-Language i18n (`frontend/__tests__/i18n.test.ts`)**: Verified identical keys across all 10 languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`), native scripts, zero empty strings, and `rtl` direction for `ar` and `ur`.
- **Voice Availability (`frontend/src/services/speech.ts`)**: `isLanguageVoiceAvailable(language)` checks `Speech.getAvailableVoicesAsync` on native and `window.speechSynthesis.getVoices` on web, falling back safely when voices are not yet initialized.

## 3. Screen Reader & Native Voice Testing Status
- **Automated (`frontend/__tests__/accessibility.test.ts`, `voiceInput.test.ts`)**: **VERIFIED** (`8/8` suites, `56/56` tests).
- **Manual TalkBack (Android), VoiceOver (iOS), & Native `expo-speech-recognition` on Device**: **NOT TESTED** (`adb` / Android SDK / physical device not present on host).
