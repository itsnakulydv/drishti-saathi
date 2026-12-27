# Multilingual Support (Top 10 Global Languages)

Drishti Saathi supports the **2026 Ethnologue Top 10** global languages for visual accessibility analysis (`POST /analyze`), contextual follow-up Q&A (`POST /ask`), and language discovery (`GET /languages`).

## 1. Supported Languages (2026 Ethnologue Rank Order)

| Rank | Code | Name | Native Name | Locale | Script | Direction | Tesseract Pack | TTS Locale |
|---:|---|---|---|---|---|---|---|---|
| 1 | `en` | English | English | `en-US` | `Latn` | `ltr` | `eng` | `en-US` |
| 2 | `zh` | Mandarin Chinese | 中文（普通话） | `zh-CN` | `Hans` | `ltr` | `chi_sim` | `zh-CN` |
| 3 | `hi` | Hindi | हिन्दी | `hi-IN` | `Deva` | `ltr` | `hin` | `hi-IN` |
| 4 | `es` | Spanish | Español | `es-419` | `Latn` | `ltr` | `spa` | `es-419` |
| 5 | `ar` | Standard Arabic | العربية الفصحى | `ar` | `Arab` | `rtl` | `ara` | `ar` |
| 6 | `fr` | French | Français | `fr-FR` | `Latn` | `ltr` | `fra` | `fr-FR` |
| 7 | `bn` | Bengali | বাংলা | `bn-BD` | `Beng` | `ltr` | `ben` | `bn-BD` |
| 8 | `pt` | Portuguese | Português | `pt-BR` | `Latn` | `ltr` | `por` | `pt-BR` |
| 9 | `id` | Indonesian | Bahasa Indonesia | `id-ID` | `Latn` | `ltr` | `ind` | `id-ID` |
| 10 | `ur` | Urdu | اردو | `ur-PK` | `Arab` | `rtl` | `urd` | `ur-PK` |

`backend/app/languages.py` is the single source of truth for all language metadata, OCR pack mappings, TTS locales, and prompt output instructions. Unsupported language codes (e.g., `ru`, `de`) return HTTP `422`. Omitting `language` defaults to `en`.

---

## 2. Tesseract OCR Language Mapping & Fail-Closed Behavior

- In Path B (`IMAGE_PROCESSING_MODE=ocr_then_hydrogen`), `TesseractOCRService.extract_text(image_bytes, language)` maps the requested language code to its Tesseract `ocr_code` (e.g., `zh` → `chi_sim`, `hi` → `hin`, `ar` → `ara`, `ur` → `urd`).
- **Dual-Script Combination (`<ocr_code>+eng`)**: For non-English languages, OCR uses `<ocr_code>+eng` when the `eng` pack is also installed (so mixed notices with English room numbers/timings like `Room 204` or `10:00 AM - 1:00 PM` are read accurately), or `<ocr_code>` alone if `eng` is absent.
- **No Silent Fallback**: If the requested `<ocr_code>` pack is not installed (or `tesseract` is missing), OCR raises `ProviderUnavailableError` (`503`) rather than silently falling back to `eng`.
- **Honest `GET /languages` Discovery**: `GET /languages` queries installed Tesseract packs via `get_installed_languages()` and sets `ocr_available: true/false` per language without exposing filesystem paths or environment details.

---

## 3. Verified vs. Blocked Status (OCR & Live Hydrogen)

- **`AI_PROVIDER=mock` (`MockProvider`) — VERIFIED**: Returns deterministic, native-script `[MOCK MODE]` responses for all 10 languages on `POST /analyze` and `POST /ask`, preserving `extracted_text` and identifiers (`Room 204`, `10:00 AM - 1:00 PM`) verbatim.
- **Live `agy` (`gemini-4-hydrogen`) + Tesseract OCR — BLOCKED ON HOST**: Neither `agy` nor `tesseract` is installed on this host machine. Live multi-language OCR and live Hydrogen inference have **not** been executed here; OCR pack selection, missing-pack `503` behavior, Unicode/RTL preservation, and empty-OCR localization are verified via unit tests with mocked subprocesses and mocked `pytesseract`.

---

## 4. Script, RTL, Font & Device TTS Notes

- **Simplified Chinese (`zh`, `Hans`)**: Uses Simplified Chinese (`中文（普通话）`), never Traditional Chinese (`zh-TW`).
- **Devanagari Hindi (`hi`, `Deva`) & Bengali (`bn`, `Beng`)**: Always output in native Devanagari (`हिन्दी`) and Bengali (`বাংলা`) scripts—never Romanized Hinglish/Banglish.
- **Modern Standard Arabic (`ar`, `Arab`, `rtl`) & Urdu (`ur`, `Arab`, `rtl`)**: Both use right-to-left (`direction: "rtl"`) Arabic script. Urdu (`ur-PK`) requires **Nastaliq** or Arabic-compatible fonts on client UIs for legible rendering, and clients should apply `dir="rtl"` based on the `direction` field from `GET /languages`.
- **Regional Variants**: `es` targets Latin American Spanish (`es-419`); `pt` targets Brazilian Portuguese (`pt-BR`).
- **Device TTS Dependencies**: The backend returns text and `tts_locale` metadata; actual speech synthesis depends on the client OS/browser/mobile TTS engine having the corresponding voice pack installed (e.g., `hi-IN`, `zh-CN`, `ur-PK`, `bn-BD`).
