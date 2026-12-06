# NileCare — Clinic & Privacy Approval Pack
Date: 2026-10-30
Status: **DRAFT — FOR COMPLETION BY THE CLINIC AND EGYPTIAN COUNSEL; NOT AN APPROVAL OR LEGAL OPINION**

> Do not enter patient data in this document. Complete organizational contact details only. Blank fields are intentional; NileCare must not infer or invent them.

## A. Controller and accountability
| Required decision | Clinic-provided answer |
|---|---|
| Legal name of data controller | [TO BE COMPLETED] |
| Commercial/registered address | [TO BE COMPLETED] |
| Official privacy contact email/phone | [TO BE COMPLETED] |
| Appointed Data Protection Officer (name/title) | [TO BE COMPLETED] |
| DPO contact channel | [TO BE COMPLETED] |
| Internal operational owner | [TO BE COMPLETED] |
| Authorized signatory and authority | [TO BE COMPLETED] |

## B. Purpose-by-purpose processing register
Complete one row per distinct purpose. Do not bundle service coordination, clinical care, marketing, analytics, recordings, or AI processing.

| Purpose | Minimum data fields | Controller/processor roles | Lawful basis (counsel-approved) | Consent text/version | Retention rule | Approved recipients |
|---|---|---|---|---|---|---|
| Appointment/service request | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [VERSION] | [APPROVED PERIOD] | [LIST] |
| Clinic coordination/follow-up | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [VERSION] | [APPROVED PERIOD] | [LIST] |
| Billing/payment evidence | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [VERSION] | [APPROVED PERIOD] | [LIST] |
| Marketing (separate opt-in) | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [SEPARATE VERSION] | [APPROVED PERIOD] | [LIST] |
| WhatsApp/voice/recording (separate opt-in) | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [SEPARATE VERSION] | [APPROVED PERIOD] | [LIST] |
| AI-assisted processing (separate assessment) | [TO BE COMPLETED] | [TO BE COMPLETED] | [COUNSEL] | [SEPARATE VERSION] | [APPROVED PERIOD] | [LIST] |

## C. Data minimization and sensitive-data decision
- [ ] Clinic confirms the exact fields needed for each purpose.
- [ ] Clinic and counsel classify whether any field reveals health status or otherwise constitutes sensitive personal data.
- [ ] No diagnosis, symptoms, medical history, medical records, images, prescriptions, or clinical free text are enabled until the specific workflow is approved.
- [ ] Children/minors are either excluded or a guardian identity/authority and consent procedure is documented.
- [ ] Counsel confirms applicable licence/permit, explicit written consent, security, DPO, and healthcare-sector obligations before any sensitive-data processing.

## D. Processors, systems, locations, and transfers
| Provider/system | Service and data accessed | Processor/subprocessor status | Hosting country/region | Transfer mechanism/approval | DPA signed? |
|---|---|---|---|---|---|
| NileCare application | [TO BE COMPLETED] | [TO BE COMPLETED] | [VERIFY] | [COUNSEL] | [YES/NO] |
| Database/storage | [TO BE COMPLETED] | [TO BE COMPLETED] | [VERIFY] | [COUNSEL] | [YES/NO] |
| Messaging/voice | Disabled unless separately approved | [TO BE COMPLETED] | [VERIFY] | [COUNSEL] | [YES/NO] |
| Analytics/AI | Disabled unless separately approved | [TO BE COMPLETED] | [VERIFY] | [COUNSEL] | [YES/NO] |
| Backups/support/logging | [TO BE COMPLETED] | [TO BE COMPLETED] | [VERIFY] | [COUNSEL] | [YES/NO] |

## E. Retention and data-subject request operations
For every data category, define a retention period and trigger, legal hold exceptions, backup expiry, and verifiable deletion procedure. The current local demo has **no automatic retention/deletion schedule**; synthetic records can remain in the isolated local database until that test database is explicitly removed. This is not an approved patient-data retention period.

| Data category | Retention period/trigger | Legal hold | Primary deletion | Backup/log deletion | Owner |
|---|---|---|---|---|---|
| Contact/appointment | [TO BE COMPLETED] | [TO BE COMPLETED] | [PROCESS] | [PROCESS] | [OWNER] |
| Sensitive clinical data (if ever approved) | [TO BE COMPLETED] | [TO BE COMPLETED] | [PROCESS] | [PROCESS] | [OWNER] |
| Billing/payment | [TO BE COMPLETED] | [TO BE COMPLETED] | [PROCESS] | [PROCESS] | [OWNER] |
| Consent/audit evidence | [TO BE COMPLETED] | [TO BE COMPLETED] | [PROCESS] | [PROCESS] | [OWNER] |

Document the intake channel, identity verification, response owner, and approved handling for access, correction, deletion, objection, consent withdrawal, and complaints to the PDPC.

## F. Security and incident readiness
- [ ] Data inventory / records of processing completed.
- [ ] Risk assessment / DPIA completed where required.
- [ ] Encryption in transit and at rest verified; key custody and rotation documented.
- [ ] Least-privilege roles, MFA, staff access reviews, and audit logging tested.
- [ ] Backups, restore testing, deletion propagation, and vendor access reviewed.
- [ ] Incident response owner, escalation contacts, decision authority, and notification timelines approved by counsel.
- [ ] Staff training and confidentiality commitments completed.
- [ ] Vendor DPAs, subprocessor list, and breach cooperation terms reviewed.

## G. Arabic privacy notice — approval inputs
The published notice must be Arabic-first, clear, accessible, and consistent with the actual live system. Complete all fields before drafting the final notice:
- Controller identity and contact: [SECTION A]
- DPO contact: [SECTION A]
- Data categories and purposes: [SECTIONS B/C]
- Lawful basis per purpose: [SECTION B — COUNSEL]
- Recipients/processors and countries: [SECTION D]
- Retention periods/criteria: [SECTION E]
- Rights, request channel, withdrawal and complaint route: [SECTION E]
- PDPC complaint information: [COUNSEL TO VERIFY CURRENT OFFICIAL DETAILS]
- Notice version, approval date, approver: [TO BE COMPLETED]

## H. Explicit channel and feature approvals
Each item requires a separate documented decision; silence or general clinic approval is not consent.
- [ ] Real patient intake (scope and approved fields attached)
- [ ] WhatsApp messaging (provider, sender identity, templates, opt-in and opt-out)
- [ ] Voice calls and call recording (provider, scripts, notice, consent and retention)
- [ ] Marketing communications (separate opt-in and suppression process)
- [ ] AI processing (provider, purpose, data minimization, transfer assessment and human oversight)
- [ ] Payment collection and reconciliation (merchant, fees, refund terms and evidence)
- [ ] Production hosting and custom domain

## I. Legal and clinic sign-off
| Sign-off | Name / organization | Decision / conditions | Date | Signature or verifiable approval reference |
|---|---|---|---|---|
| Egyptian privacy counsel | [TO BE COMPLETED] | [APPROVED / CHANGES REQUIRED] | [DATE] | [REFERENCE] |
| Data Protection Officer | [TO BE COMPLETED] | [APPROVED / CHANGES REQUIRED] | [DATE] | [REFERENCE] |
| Clinic controller / authorized signatory | [TO BE COMPLETED] | [APPROVED / CHANGES REQUIRED] | [DATE] | [REFERENCE] |
| NileCare operational owner | [TO BE COMPLETED] | [ACKNOWLEDGED] | [DATE] | [REFERENCE] |

## J. Go-live release gate
A production release remains **BLOCKED** until all applicable items are evidenced:
- [ ] Sections A–I completed and approved.
- [ ] Counsel confirms the applicable Law 151/2020 and Executive Regulations requirements, licensing/permit and PDPC approval position against the Arabic official texts/current regulator guidance.
- [ ] Approved notice and purpose-specific consent are implemented and versioned.
- [ ] Production data map, processors, hosting countries, and transfer safeguards match the live configuration.
- [ ] Security, rights requests, deletion, incident response, and audit evidence pass independent tests.
- [ ] Clinic scope, pricing, service terms, refund/payment process, staff owner, and training are approved.
- [ ] Each external channel is independently configured and verified; otherwise it remains disabled.
- [ ] Final release approval is recorded with a named accountable owner.

**Current safe operating mode:** local synthetic demo only. No real patient data, external messaging/calls, payment, marketing, or AI processing. Do not change this boundary based on this template alone.

## Source references for counsel to re-check
- Egypt PDPC laws and regulations portal: https://pdpc.gov.eg/en/laws-regulations
- PDPC Privacy Notice guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/Privacy%20Notice.pdf
- PDPC Consent guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/DSConsent.pdf
- PDPC DPO guideline: https://pdpc.gov.eg/assets/pdf-data/Guidelines/DPO.pdf

This is an operational approval worksheet, not legal advice, a regulatory filing, or proof of compliance.
