# Drishti Saathi — API Documentation

Base URL (local development): `http://127.0.0.1:8000`

If `LOCAL_APP_TOKEN` is configured in `.env` (required when `HOST` is non-loopback such as `0.0.0.0`), include the header:
```http
X-App-Token: <your-local-app-token>
```
on `POST /analyze` and `POST /ask`. UTF-8 tokens are supported and compared in constant time before multipart/JSON parsing.

---

## 1. `GET /health`

Reports service liveness and the **configured** AI provider without invoking `agy` or consuming model quota. In `antigravity_cli` mode, `"status": "ok"` only indicates that `agy` and Tesseract (`eng+hin`) binaries/packs were found locally—it does **not** verify external `agy` authentication, quota, or live inference readiness. Rate-limited per direct peer IP (`max(RATE_LIMIT_PER_MINUTE * 3, 60)` req/min).

### Example Response (`AI_PROVIDER=mock`)
```json
{
  "status": "ok",
  "service": "drishti-saathi-backend",
  "ai_mode": "mock",
  "model": null,
  "version": "1.0.0"
}
```

### Example Response (`AI_PROVIDER=antigravity_cli`, CLI & OCR present)
```json
{
  "status": "ok",
  "service": "drishti-saathi-backend",
  "ai_mode": "antigravity_cli",
  "model": "gemini-4-hydrogen",
  "version": "1.0.0"
}
```
*(Returns `"status": "degraded"` if `agy` is missing or `tesseract` / configured `eng+hin` language packs are unavailable.)*

---

## 1b. `GET /languages`

Returns the 10 supported languages in 2026 Ethnologue rank order (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`), including script, text direction (`ltr`/`rtl`), `tts_locale`, and honest `ocr_available` per language.

### Example Response (`200 OK`)
```json
{
  "languages": [
    {
      "code": "en",
      "name": "English",
      "native_name": "English",
      "rank": 1,
      "locale": "en-US",
      "script": "Latn",
      "direction": "ltr",
      "tts_locale": "en-US",
      "ocr_available": false
    },
    {
      "code": "zh",
      "name": "Mandarin Chinese",
      "native_name": "中文（普通话）",
      "rank": 2,
      "locale": "zh-CN",
      "script": "Hans",
      "direction": "ltr",
      "tts_locale": "zh-CN",
      "ocr_available": false
    }
  ]
}
```
*(Truncated to 2 of 10 entries; see [Multilingual Support](docs/MULTILINGUAL_SUPPORT.md) for the full 10-language table.)*

---

## 2. `POST /analyze`

Analyzes an uploaded image (`JPEG`, `PNG`, or `WEBP`; max `10 MB` image / `11 MB` total multipart body; max `4096x4096` px; max `16,777,216` pixels) and returns structured accessibility information in any of the 10 supported languages (`en`, `zh`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`).

### Request (`multipart/form-data`)
- `image`: binary image file
- `language`: one of `"en"`, `"zh"`, `"hi"`, `"es"`, `"ar"`, `"fr"`, `"bn"`, `"pt"`, `"id"`, `"ur"` (defaults to `"en"`; unsupported codes return `422`)

### Example Request (`curl`)
```bash
curl -X POST http://127.0.0.1:8000/analyze \
  -F "image=@notice.jpg" \
  -F "language=en"
```

### Example Response (`200 OK`, English, `mock` mode)
```json
{
  "success": true,
  "language": "en",
  "description": "[MOCK MODE] Simulated analysis of uploaded JPEG image (120x80 px). Sample hospital OPD notice for Cardiology.",
  "extracted_text": "[MOCK MODE] City Hospital OPD Notice\nDepartment: Cardiology\nRoom: 204 (Second Floor)\nTime: 10:00 AM - 1:00 PM\nFee: Rs. 200",
  "important_details": [
    "Department: Cardiology",
    "Room: 204",
    "Floor: Second Floor",
    "Time: 10:00 AM - 1:00 PM",
    "Fee: Rs. 200"
  ],
  "action_summary": "[MOCK MODE] Go to Room 204 on the Second Floor for Cardiology OPD between 10:00 AM and 1:00 PM.",
  "spoken_response": "[MOCK MODE] Please go to Room 204 on the second floor for Cardiology between 10 AM and 1 PM.",
  "uncertainty": [
    "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed.",
    "Simulated notice content is for development and testing only."
  ]
}
```

### Example Response (`200 OK`, Hindi Devanagari, `mock` mode)
```json
{
  "success": true,
  "language": "hi",
  "description": "[MOCK MODE] यह एक PNG छवि (120x80 px) का सिम्युलेटेड विश्लेषण है। अस्पताल के नोटिस के अनुसार कार्डियोलॉजी ओपीडी Room 204 में है।",
  "extracted_text": "[MOCK MODE] City Hospital OPD Notice\nDepartment: Cardiology\nRoom: 204 (Second Floor)\nTime: 10:00 AM - 1:00 PM\nFee: Rs. 200",
  "important_details": [
    "Department: Cardiology",
    "Room: 204",
    "Floor: Second Floor",
    "Time: 10:00 AM - 1:00 PM",
    "Fee: Rs. 200"
  ],
  "action_summary": "[MOCK MODE] आपको कार्डियोलॉजी ओपीडी के लिए दूसरी मंजिल पर Room 204 में सुबह 10:00 बजे से दोपहर 1:00 बजे के बीच जाना है।",
  "spoken_response": "[MOCK MODE] आपको कार्डियोलॉजी ओपीडी के लिए दूसरी मंजिल पर Room 204 में सुबह 10 से दोपहर 1 बजे के बीच जाना है।",
  "uncertainty": [
    "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed.",
    "Simulated notice content is for development and testing only."
  ]
}
```

---

## 3. `POST /ask`

Stateless contextual follow-up Q&A (`64 KB` floor / `MAX_CONTEXT_BYTES + 32 KB` body limit). The frontend passes allowlisted fields from the previous `/analyze` response (`description`, `extracted_text`, `important_details`, `action_summary`, `uncertainty`, and optional `history` of up to 10 `{role, content}` turns) inside `context`. Unknown `context` keys are rejected with `422`.

### Request (`application/json`)
```json
{
  "question": "मुझे किस कमरा में जाना है?",
  "language": "hi",
  "context": {
    "description": "City Hospital OPD notice for Cardiology.",
    "extracted_text": "Department: Cardiology\nRoom: 204 (Second Floor)",
    "important_details": [
      "Department: Cardiology",
      "Room: 204",
      "Floor: Second Floor"
    ],
    "action_summary": "Go to Room 204 on the Second Floor.",
    "history": [
      { "role": "user", "content": "कौनसा विभाग है?" },
      { "role": "assistant", "content": "यह कार्डियोलॉजी विभाग है।" }
    ]
  }
}
```

### Example Response (`200 OK`)
```json
{
  "success": true,
  "answer": "[MOCK MODE] दी गई जानकारी के अनुसार आपको Room: 204 में जाना है।",
  "spoken_response": "[MOCK MODE] आपको Room: 204 में जाना है।",
  "uncertainty": [
    "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed."
  ]
}
```

---

## 4. Error Responses

All errors return a consistent JSON envelope without echoing secrets or raw invalid inputs:

```json
{
  "success": false,
  "error": "Request error",
  "detail": "Unsupported image format 'GIF'. Allowed: JPEG, PNG, WEBP."
}
```

| HTTP Status | Meaning |
|---|---|
| `400` | Empty file, corrupt/unreadable image, unsupported format, decompression bomb, or oversized dimensions |
| `401` | Missing or invalid `X-App-Token` when `LOCAL_APP_TOKEN` is set (enforced pre-parse at ASGI boundary) |
| `413` | Request body exceeds `11 MB` (`/analyze`) or `64 KB` (`/ask`), image > `10 MB`, `context` > `32,768` bytes, or CLI prompt > `28,000` chars |
| `422` | Invalid `language`, empty/whitespace/oversized `question`, unknown `context` keys, or malformed `context.history` (detail lists `loc` and `msg` only) |
| `429` | Per-IP rate limit or auth-failure limit exceeded (`X-Forwarded-For` ignored) |
| `500` | Unexpected internal error (returns correlation reference ID only; full traceback logged server-side) |
| `502` | Antigravity CLI process crash, oversized output (`> 1 MB`), or invalid/unparseable structured output |
| `503` | `agy` CLI or Tesseract OCR (`eng+hin`) missing, unauthenticated, or quota unavailable |
| `504` | Antigravity CLI or Tesseract OCR timed out |
