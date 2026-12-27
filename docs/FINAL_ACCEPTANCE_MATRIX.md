# Final Acceptance Matrix

| Area | Check / Requirement | Status | Evidence |
|---|---|---|---|
| Backend Tests | `backend\.venv\Scripts\pytest.exe -q` | **PASS** | `111/111` passed (mocked `agy`/`pytesseract` for CLI/OCR tests) |
| Backend Deps | `backend\.venv\Scripts\pip.exe check` | **PASS** | `No broken requirements found` |
| Production Auth (Phase H) | `backend/app/auth.py` + `PyJWT[crypto]` (`RS256`) | **PARTIAL (Unit-Tested)** | Real `RS256` sig/claims/scope (`200`/`401`/`403`/`503`) tested; live IdP **NOT TESTED** |
| Frontend TypeScript | `npm.cmd run typecheck` (`tsc --noEmit`) | **PASS** | Exit `0` |
| Frontend Unit Tests | `npm.cmd test -- --runInBand` | **PASS** | `8/8` suites, `56/56` tests passed |
| Frontend Web Bundle | `EXPO_NO_TELEMETRY=1 npx.cmd expo export --platform web` | **PASS** | Exported `dist/` (`963` modules) |
| Frontend Dep Audit | `npm.cmd audit --omit=dev` | **WARN** | `0` high/critical; `3` moderate transitive `minimatch` via `expo` |
| Native Voice STT | `expo-speech-recognition` (`58.2.0`, MIT) in `voiceInput.ts` | **PARTIAL (Unit-Tested)** | Native & web mocked tests pass; `REQUIRES_DEV_CLIENT` on Expo Go; physical device **NOT TESTED** |
| Live `agy` CLI | `Google.AntigravityCLI` (`1.6.4`) | **BLOCKED** | Winget download stalled; requires owner terminal install + Google OAuth login |
| Live Tesseract OCR | `UB-Mannheim.TesseractOCR` (`5.4.0.20240606`) | **BLOCKED** | No user-scope installer; requires Administrator `winget install --id UB-Mannheim.TesseractOCR` |
| Mobile / Screen Readers | Physical Expo Go + `adb`/Android SDK + TalkBack / VoiceOver | **NOT TESTED / BLOCKED** | `adb` / Android SDK / physical device not present on host |
