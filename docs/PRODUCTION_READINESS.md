# Production Readiness Assessment

## 1. Current Verdict: **NOT PRODUCTION-READY FOR PUBLIC MULTI-USER HOSTING**
Drishti Saathi is **ready for local/LAN development, accessibility demos, and CI verification in `AI_PROVIDER=mock` mode**, but requires the following before any public multi-user production deployment:

## 2. Production Blockers & Prerequisites
1. **Personal `agy` CLI Licensing & Quotas**: Personal Antigravity CLI accounts have 5-hour/weekly quota limits and local session persistence (`~/.gemini/antigravity/`). Do **not** expose a personal `agy` account on a public multi-user backend.
2. **Live AI & OCR Verification**: Live `agy` (`gemini-4-hydrogen`) and Tesseract OCR (`eng` + 9 target packs) are **BLOCKED** on this host and must be installed, authenticated, and integration-tested on the target server.
3. **Production Auth (Phase H Implemented & `RS256` Tested; Live IdP `NOT TESTED`)**: `ENVIRONMENT="production"` + `AUTH_MODE="oidc_jwt"` is implemented in `backend/app/auth.py` with `PyJWT[crypto]` installed and `RS256` JWT verification unit-tested (`test_production_auth.py`), but requires configuring a live OIDC IdP (`OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL`) behind HTTPS/TLS termination.
4. **Frontend Dependency Advisory**: Monitor Expo SDK updates for the 3 moderate transitive `minimatch` advisories in `@expo/fingerprint` (`npm audit --omit=dev`).
5. **Physical Accessibility & Native STT Sign-Off**: Complete TalkBack (Android), VoiceOver (iOS), and `expo-speech-recognition` (`58.2.0`) testing on a physical device with a custom Expo Dev Client (`adb` / Android SDK / physical device are not present on this host).
