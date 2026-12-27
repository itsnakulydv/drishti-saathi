# Known Limitations

1. **Live `agy` & Tesseract Binaries Absent on Host**: Neither `agy` nor `tesseract` is installed on this workspace host; live `antigravity_cli` inference and live multi-language OCR are **BLOCKED** here (verified via mocked unit tests only).
2. **Path B (`ocr_then_hydrogen`) Scope**: In `antigravity_cli` mode, only OCR-extracted text is sent to Hydrogen—non-text visual scenes (objects, obstacles, facial expressions, room layouts) cannot be interpreted without text.
3. **OCR Accuracy Caveats**: Local OCR can drop or misread negations (`not`, `नहीं`), decimal points, or blurry medicine dosages; prompts explicitly instruct the model to flag ambiguity in `uncertainty`.
4. **Frontend UI vs. Backend API Language Scope**: The backend API supports all **10** Ethnologue Top-10 languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`), and the frontend UI + i18n dictionaries cover all 10 languages as well, though device TTS voices (`expo-speech` / Web Speech) depend on OS voice packs installed on the user's device.
5. **Voice Input in Expo Go vs. Custom Dev Client**: `expo-speech-recognition` (`58.2.0`, MIT) is installed and wired in `voiceInput.ts`, but stock Expo Go does not link native speech modules and honestly reports `REQUIRES_DEV_CLIENT`; native STT requires a custom dev client / standalone build and is `NOT TESTED` on a physical device.
6. **Physical Device, `adb`, & Screen Reader Testing**: TalkBack/VoiceOver, `adb`, Android SDK, and physical Expo Go LAN flows are **NOT TESTED** / **BLOCKED** on this host.
7. **Framework & CLI Persistence**: Starlette `SpooledTemporaryFile` may spool uploads `> 1 MB` to OS temp during parsing, and `agy` may persist local records under `~/.gemini/antigravity/`.
