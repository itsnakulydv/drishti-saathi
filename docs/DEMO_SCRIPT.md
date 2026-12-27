# Demo Video Script (90–120 Seconds)

- **0:00–0:15 — Problem & Introduction**:
  - *Visual*: Title / Home screen (`http://localhost:8081`) showing Bauhaus Gallery Cream design, `StatusBadge` (`Online`), and `HeroStage3D`.
  - *Narration*: "For blind and low-vision users, everyday printed notices—hospital room slips, classroom boards, medicine labels—create daily barriers. Drishti Saathi turns visual text into clear, spoken action."
- **0:15–0:30 — Home & Accessibility Dock**:
  - *Visual*: Toggle `AccessibilityDock` (Gallery Cream ↔ Indigo Darkroom, Type Scale `A+`, Blueprint Grid).
  - *Narration*: "Built with high-contrast Gallery Cream and Indigo Darkroom themes, scalable typography up to 1.65x, and full screen-reader support."
- **0:30–0:55 — Scan Simulator & Simulated Analysis**:
  - *Visual*: Open **Scan**, select **Hospital / Classroom Notice (`classroom`, Room 204)**, toggle **OCR Mesh** overlay, and run analysis. Show **Results** screen with `DEMONSTRATION MODE — SIMULATED AI RESULTS` / `MockBackendBanner`.
  - *Narration*: "In demonstration mode—clearly labelled as simulated output—Drishti Saathi extracts key details like Room 204, Cardiology, and timings, and highlights any uncertain text."
- **0:55–1:15 — Spoken TTS & Follow-Up Q&A**:
  - *Visual*: Play `SpeechControlBar` (**Replay**), then tap **Ask Follow-Up**, ask *"Which room should I go to?"*, and show the grounded answer (`Room 204`).
  - *Narration*: "Users hear the action summary read aloud and can ask stateless follow-up questions grounded strictly in the scanned notice."
- **1:15–1:35 — Bilingual Hindi Switch & `hindi_notice`**:
  - *Visual*: Switch language to **Hindi (`हिन्दी`)** and run the **Printed Hindi Notice (`hindi_notice`)** scenario; point out Devanagari script (`कमरा 204`) and Hindi TTS.
  - *Narration*: "Drishti Saathi supports 10 global languages—including Devanagari Hindi and RTL Arabic and Urdu—with native-script speech output."
- **1:35–1:50 — Vision & Impact Close**:
  - *Visual*: Return to Home (`ArchitectureInspector` / `RoadmapAccordion`).
  - *Narration*: "Stateless, privacy-first, and built for real-world accessibility—see less, understand more, live independently."

## Recovery Steps & Do-Not-Show List
- **If backend is offline**: Tap **Try Demo Mode** on the error card to continue seamlessly with clearly labelled sample data.
- **Do NOT show**: `.env` files, terminal windows containing tokens/keys, or Settings token input values.
