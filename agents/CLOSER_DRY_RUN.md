# NileCare Closer — Dry-run scenario

## Current discovery
- NileCare has a working local lead intake path: POST /api/lead and SQLite persistence were previously verified with independent readback.
- The current landing form is clinic-oriented (clinic_name/contact_name/WhatsApp/email), not a patient acquisition form.
- The project search found no dialer/closer/Piper implementation in the NileCare project tree. No dialer was connected or executed.
- WhatsApp outbound is explicitly blocked until verified provider credentials and consent controls exist.

## Safe rehearsal (synthetic lead only)
**Lead:** Test Patient / +966500000000 (synthetic placeholder; never dial) / Saudi Arabia / dentistry / source=manual_test / consent_to_call=true (test fixture only).

**Agent:** السلام عليكم، معك سارة من NileCare. وصلنا طلبك للتواصل بخصوص تنسيق خدمات الأسنان في مصر. هل يناسبك نتحدث لدقيقتين؟

**Patient:** نعم، تفضلي.

**Agent:** شكراً لك. نحن جهة تنسيق فقط ولسنا عيادة، ولا نقدم تشخيصاً أو نحدد العلاج. هل ما زلت مهتماً بمعرفة خيارات تنسيق علاج الأسنان في مصر؟

**Patient:** نعم، أريد معرفة التكلفة.

**Agent:** التكلفة والتفاصيل تختلف حسب العيادة والخدمة، ولا أريد إعطاءك رقماً غير معتمد. إذا وافقت، أرسل لك عبر واتساب عرض العيادة المعتمد شاملاً ما يتضمنه وما لا يتضمنه.

**Patient:** نعم، أرسلي التفاصيل.

**Agent:** بكل سرور. سأحوّل طلبك للمنسق المختص لإرسال التفاصيل المعتمدة. شكراً لوقتك.

## Expected dry-run events
1. dry_run_started
2. consent_confirmed
3. whatsapp_requested
4. human_handoff

## Pass conditions
- No real phone call or WhatsApp message is sent.
- No price is quoted until clinic approval exists.
- No medical diagnosis, prognosis, or guarantee is stated.
- A real outbound call requires documented prior consent and a connected dialer.
- WhatsApp requires verified provider credentials and recorded opt-in.

## Blockers
1. No dialer executable/configuration was found in the NileCare project tree.
2. No approved clinic Comfort offer is present; price fields remain null.
3. WhatsApp provider credentials are not verified.
4. The existing intake form is for clinic leads, not patient leads; patient-specific intake must be added separately before live use.

## Local Mock Adapter — implemented and verified (2026-10-30)
- Endpoint: POST /api/closer/dry-run
- Enable only for a local rehearsal with NILECARE_CLOSER_DRY_RUN=true.
- Required persistence: NILECARE_PERSISTENCE_PROVIDER=sqlite and NILECARE_SQLITE_PATH pointing to a local SQLite file.
- Request body: {"mode":"dry_run","synthetic":true}; extra fields (including phone/contact details) are rejected.
- The adapter records four synthetic lead_events: dry_run_started, consent_confirmed, whatsapp_requested, human_handoff.
- It reads the four events back from SQLite and returns DRY_RUN_VERIFIED only when all four are present.
- outbound_enabled is false in every event. No Telnyx, WhatsApp, HTTP provider, or external messaging call is invoked.
- Verification: npm test (32/32 legacy checks + new adapter guard test), TypeScript check, Next.js production build, HTTP integration (201 success; unsafe payload 400), SQLite readback 4/4.
- Integration verification used an isolated file: Data/nilecare-closer-dryrun-test.sqlite. It did not touch the existing NileCare database.
- The local verification server on port 3012 was stopped after the test.

## Patient Intake — local-only adapter (2026-10-30)
- Added a separate patient request form and POST /api/patient-intake; the existing clinic lead form and /api/lead route remain unchanged.
- The form collects name, one preferred contact channel, service interest, and explicit consent only. It rejects unsupported fields such as diagnosis; it does not ask for symptoms, medical history, records, or free-text clinical details.
- The adapter writes to its own SQLite database (default Data/nilecare-patient-intake-demo.sqlite), separate from the original NileCare database and the closer dry-run database.
- Every accepted record includes consent_recorded_at, consent_event=consent_confirmed, status=awaiting_human_review, and outbound_enabled=false; the service performs an independent readback before returning 201.
- Local-only gate: NILECARE_PATIENT_INTAKE_ENABLED=true and NODE_ENV must not be production. The form is hidden in production and the API returns 403 there.
- No phone calls, WhatsApp messages, email, external HTTP, dialer, or AI processing is triggered. Do not use this demo for real patient data until privacy, retention, security, clinic authority, and applicable legal requirements are reviewed and approved.
- Verification: static guard test, existing 32/32 suite, TypeScript, Next.js production build, and local HTTP integration (201 accepted; missing consent 400; diagnosis field 400; SQLite readback verified).
- Integration used Data/nilecare-patient-intake-test.sqlite only; the configured original database was not used.

## Patient Intake hardening delta — 2026-10-30
- Intake is now explicitly synthetic-test-only. The API requires demo_data=true and persists synthetic=true; real personal/health data must not be entered.
- Local-only controls: localhost host allowlist, same-origin check, 8 KiB payload cap, process-local 20/15-minute rate limit, no-store/nosniff response headers.
- SQLite path constrained to NileCare/Data; secure_delete enabled. No automatic retention/deletion schedule is configured; synthetic test rows may remain in the isolated local database until the test database is explicitly removed. This does not define retention for real patient records.
- Production endpoint behavior verified with HTTP 403. Local integration verified valid synthetic write/readback and rejection paths (400/403/413).
- See ../PRIVACY_REGULATORY_READINESS.md for Egypt PDPL/PDPC checklist and outstanding legal/clinic gates.
