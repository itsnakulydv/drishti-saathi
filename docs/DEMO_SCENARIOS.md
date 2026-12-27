# Demo Scenarios Reference

All 4 synthetic demo scenarios in `frontend/src/services/demoService.ts` are clearly flagged with `isDemo: true` and display the **DEMONSTRATION MODE — SIMULATED AI RESULTS** banner.

| Scenario ID | Label (EN) | Extracted Text (Sample) | Description Summary | Spoken Response Focus | Uncertainty / Safety Note |
|---|---|---|---|---|---|
| `classroom` | Classroom / Hospital Notice | `City Hospital OPD Notice` / `Department: Cardiology` / `Room: 204 (Second Floor)` / `Time: 10:00 AM - 1:00 PM` | Printed hospital/classroom notice with room number, floor, timings, and fee | Directs user to Room 204 on the Second Floor between 10 AM and 1 PM | Notes simulated sample data (`Demo Mode`) |
| `hindi_notice` | Printed Hindi Notice | `सिटी हॉस्पिटल ओपीडी सूचना` / `विभाग: कार्डियोलॉजी` / `कमरा: 204 (दूसरी मंजिल)` | Printed Devanagari Hindi notice with Cardiology OPD, Room 204, and timings | Natural Devanagari Hindi TTS directing user to `कमरा 204` | Notes simulated sample data (`Demo Mode`) |
| `study_desk` | Study Desk | `Physics Lab Notes — Optics` / `Experiment 4: Focal Length` / `Due: Friday 4:00 PM` | Desk scene with handwritten lab notebook and water bottle | Summarizes lab experiment title and Friday 4:00 PM deadline | Notes simulated sample data & partial desk visibility |
| `medicine_label` | Medicine Label (Low-Confidence) | `Paracetamol 500mg Tablets` / `Dosage: [blurry]` / `Expiry: [partially obscured]` | Fictional medicine bottle label with intentionally obscured dosage/expiry | Advises user **not** to guess dosage and to verify with a pharmacist/doctor | Explicit high-priority low-confidence safety warning in `uncertainty` |
