# OCR Setup & Validation (`TesseractOCRService`)

## 1. Host Status
- **Status on this workspace**: **BLOCKED** — `UB-Mannheim.TesseractOCR` (`5.4.0.20240606`) has no user-scope installer and is not installed on this host (requires Administrator `winget install --id UB-Mannheim.TesseractOCR`).
- **Automated coverage**: All OCR preprocessing, timeout (`504`), missing binary/pack (`503`), dual-script `<ocr_code>+eng` selection, and EXIF rotation behaviors are verified via mocked unit tests (`111/111` backend tests passing).

## 2. Preprocessing Pipeline (`backend/app/services/ocr.py`)
Before calling `pytesseract.image_to_string(..., config="--psm 6", timeout=OCR_TIMEOUT_SECONDS)`:
1. `ImageOps.exif_transpose(img)` corrects smartphone EXIF rotation.
2. Converts to 8-bit grayscale (`"L"`).
3. Applies gentle `ImageOps.autocontrast(gray, cutoff=1)` (preserving Devanagari matras and thin Indic/Arabic strokes without destructive binarization).
4. Upscales 2x with `Image.Resampling.BICUBIC` when `min(width, height) < 800` and `max(width, height) * 2 <= 4096`.

## 3. Installing Tesseract on Windows
```powershell
winget install UB-Mannheim.TesseractOCR
tesseract --version
tesseract --list-langs
```
Required Tesseract packs for all 10 supported languages: `eng`, `chi_sim`, `hin`, `spa`, `ara`, `fra`, `ben`, `por`, `ind`, `urd`.
- Non-English requests run `<ocr_code>+eng` when `eng` is installed, or `<ocr_code>` alone otherwise.
- Missing target `<ocr_code>` raises `ProviderUnavailableError` (`503`) with **no silent fallback** to `eng`.
- `GET /languages` reports honest `ocr_available` per language without leaking filesystem paths.
