# NileCare — Privacy & Regulatory Readiness Pack
Date: 2026-10-30
Status: DRAFT FOR CLINIC / EGYPTIAN COUNSEL REVIEW — NOT APPROVED FOR PRODUCTION

## 1. Current technical boundary
- Patient Intake is a local demonstration only. Production requests are denied; the UI is hidden in production.
- The endpoint accepts only synthetic test records and requires both consent=true and demo_data=true.
- It rejects unapproved fields, is restricted to localhost, enforces same-origin when Origin is present, caps the body at 8 KiB, and rate-limits to 20 requests per 15 minutes per running process.
- Responses are no-store/nosniff. SQLite is isolated under NileCare/Data and secure_delete is enabled. There is no automatic retention/deletion schedule in the current demo; synthetic rows may remain in the isolated local database until the test database is explicitly removed.
- No actual patient details should be entered. No calls, WhatsApp, email, payment, AI analysis, or third-party data transfer are enabled.
- Retention, backup expiry, and deletion propagation are unresolved. Do not infer a retention period or use this demo for real personal/health data.

## 2. Egyptian regulatory baseline to validate with counsel
Primary framework: Egypt Personal Data Protection Law No. 151 of 2020 and its Executive Regulations issued by Ministerial Decree No. 816 of 2025. Official PDPC resources must be checked again at implementation/launch.

The PDPC's official Privacy Notice guideline says a notice should include:
- Controller/data-user identity and contact details, and DPO contact details.
- Data categories, lawful basis, specific purposes, recipients, cross-border transfer basis/countries (if any).
- Retention period or criteria, data-subject rights and request channels, and right to complain to PDPC.
- Arabic as the primary language, with clear, visible, concise and accessible wording.

The PDPC's official consent guideline describes consent as a clear affirmative action for specific, defined purposes and covers withdrawal and consent records. The correct lawful basis must be determined for each purpose; a checkbox alone does not settle every legal requirement.

Health information is sensitive personal data under Law 151/2020. Before processing real health data, counsel must determine the applicable PDPC licence/permit, explicit written consent, security and DPO obligations, and any healthcare-sector requirements. Do not assume ordinary contact-form consent is sufficient.

## 3. Decisions required from the clinic/controller (do not invent)
- Legal controller name, registered address, and official contact.
- Named Data Protection Officer and contact channel.
- Exact purposes: appointment request, patient relationship, billing, clinical care, marketing (separate purpose/choice).
- Lawful basis for each purpose and the approved wording/evidence for consent.
- Whether any collected field reveals health status; which fields are strictly necessary.
- Patient eligibility and child/minor handling; guardian verification and consent workflow.
- Approved recipients/processors: clinic staff, hosting, database, messaging, call provider, analytics, AI provider.
- Hosting/storage countries and every cross-border transfer route; applicable licence/permit/adequacy and safeguards.
- Retention schedule by data category and legal basis; deletion/rectification/access/withdrawal process.
- Security controls, access roles, audit log, encryption/key management, backup deletion, incident response and breach notification owner/timelines.
- Clinic-approved service catalogue, prices, terms, refund policy and appointment workflow.

## 4. Launch gate — all must be evidenced
- [ ] Egyptian counsel signs off the applicability assessment and legal basis.
- [ ] Controller/processor licensing or permits and PDPC approvals are confirmed where required.
- [ ] DPO appointed and operational.
- [ ] Arabic privacy notice approved and published with all PDPC-required content.
- [ ] Consent copy and mechanism approved; versioned proof and withdrawal workflow tested.
- [ ] ROPA / data inventory completed, including recipients, locations, retention and transfer basis.
- [ ] DPIA / risk assessment completed where required by counsel/PDPC.
- [ ] Encryption at rest and in transit, key custody, least privilege, MFA, backups and access logging independently tested.
- [ ] Deletion, access, correction, objection/withdrawal and complaint workflows tested end-to-end.
- [ ] Incident response and breach escalation procedure approved and rehearsed.
- [ ] Vendor DPAs, subprocessor list, hosting location and cross-border transfer safeguards approved.
- [ ] Clinic confirms the data controller, operational owner, staff training and go-live approval in writing.
- [ ] Separate approval for marketing, WhatsApp, voice calls, recordings and AI processing; no bundled consent.

## 5. Draft Arabic privacy notice skeleton — placeholders intentionally unresolved
**إشعار الخصوصية — مسودة غير معتمدة**

المتحكم في البيانات: [الاسم القانوني للعيادة/الجهة]
العنوان ووسيلة التواصل: [يُستكمل]
مسؤول حماية البيانات ووسيلة التواصل: [يُستكمل]

البيانات التي قد تُجمع: [تُحدد بدقة بعد اعتماد الحقول]
الغرض من الجمع والمعالجة: [غرض محدد لكل عملية]
الأساس القانوني: [يعتمده المستشار القانوني]
الجهات التي قد تتلقى البيانات: [قائمة العيادة ومقدمي الخدمة]
مكان التخزين وأي نقل خارج مصر: [الدول والمزودون والأساس/التصريح]
مدة الاحتفاظ ومعيار الحذف: [مدة معتمدة لكل فئة]
حقوق صاحب البيانات وطريقة ممارستها: [قناة الطلبات والمهلة والإجراء]
سحب الموافقة أو الاعتراض: [قناة واضحة وآلية تنفيذ]
الشكاوى إلى مركز حماية البيانات الشخصية: [الرابط/القناة الرسمية المعتمدة]

لا يُنشر هذا النص ولا يُستخدم لجمع بيانات حقيقية قبل استكمال الحقول واعتماده قانونيًا ومن جهة التحكم.

## 6. Sources checked
- PDPC official Privacy Notice guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/Privacy%20Notice.pdf
- PDPC official Consent guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/DSConsent.pdf
- PDPC official DPO guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/DPO.pdf
- PDPC laws and regulations portal: https://pdpc.gov.eg/en/laws-regulations
- Executive Regulations (English translation; verify against Official Gazette/Arabic original): https://eg.andersen.com/wp-content/uploads/2026/02/Law-No.-151-of-2020.pdf
- Law No. 151/2020 (English translation; verify against Arabic original): https://www.dpo-india.com/Resources/privacy_laws_in_africa_nations/data_protection_law_egypt_en_mbh.pdf

This is an engineering readiness checklist, not legal advice or a determination that NileCare is compliant.


## 7. Clinic completion worksheet
See `CLINIC_APPROVAL_PACK.md` for the fillable clinic/counsel decision register covering controller/DPO identity, purpose-specific lawful basis and consent, data categories and minors, processors/hosting/cross-border transfers, retention and rights requests, security/incident readiness, separate channel approvals, and sign-off. Complete it with the clinic and Egyptian counsel; do not infer answers. It does not authorize production processing.
