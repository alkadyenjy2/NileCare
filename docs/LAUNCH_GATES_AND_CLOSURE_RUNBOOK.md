# CURRENT OVERRIDE — 2026-12-14 (supersedes historical instructions below)

Owner decision is **multi-clinic SaaS**: Patient → Central NileCare Intake → platform assignment → clinic tenant. The patient never supplies `tenant_id`.

- GitHub PR #26 remains OPEN / DRAFT / UNMERGED. Head: `5f17c7502ef7e8b44677adb0a7d60021f32a9541`. CI run #202 and Neon branch automation #79 are completed SUCCESS; Vercel commit status is SUCCESS (Preview status only).
- Local `npm test` on 2026-12-14 passed all suites: source 59/59, request-body 3/3, safety 15/15, persistence policy 10/10, Supabase health 4/4, multi-tenant 8/8, auth config 7/7, platform-admin allowlist 4/4, clinic-creation guard 2/2, Data API auth 14/14, central intake 8/8; Closer and Patient Intake tests passed. TypeScript passed; `npm audit --audit-level=moderate` reports 0 vulnerabilities. Next.js build result is still being verified.
- Neon Auth server integration, sign-in/out, authenticated dashboard, clinic listing/selection, platform-admin clinic creation and JWT/Data API auth helpers exist locally. Patient Intake remains synthetic/local-demo only and production-denied. Central intake queue UI and a secure central-intake production API route remain unverified/not implemented.
- Neon Preview branch `br-delicate-dream-b4qejk3w` is READY; `neon_auth.organization`, `auth.user_id()`, and `auth.organization_id()` exist and migration 004 is present. Read-only query confirms migration 005 tables are absent. Migration 005 exists in GitHub but has NOT been applied.
- The separate `nilecare-isolated-test` Neon project has no Neon Auth schema and is not a valid migration-005 target.
- No Production database write, migration, merge, or deployment was performed. Do not use real patient data.

**Remaining release gates:** validate migration 005 on a safe Neon Auth-enabled disposable branch; provision/verify platform-admin UUID; implement central operator queue and secure assignment/transfer API; run two-user/two-clinic synthetic Preview acceptance; verify Vercel settings/environment and backup/restore; obtain clinic/controller and Egyptian privacy-counsel approvals. Keep PR Draft and Production RELEASE HOLD.

Owner decision is **multi-clinic SaaS**. Single-tenant is rejected. GitHub owner access is restored and hardening PR #26 is OPEN / DRAFT / NOT MERGED; CI-verified implementation commit is `cd1a3e2d23e138f76cb79059ca697555253336a9`. Hosted CI #194 passed all 12 verification steps, including the multi-tenant isolation suite. Vercel commit status is SUCCESS (Preview check only); project settings/environment readback remains NOT VERIFIED.

A multi-tenant foundation is now in the isolated candidate:
- `supabase/004_multi_tenant_isolation.sql` adds tenant_id to all five tenant-owned tables, composite tenant/lead constraints, membership-aware policies, and FORCE RLS.
- Neon Managed Better Auth + Organization plugin + Data API were provisioned on the ephemeral Neon Preview branch only. Migration 004 applied to that branch; Production remains untouched.
- Local PGlite isolation test passes 8/8 and is included in `npm test`.
- The Neon Organization plugin is Beta. Actual login, active-organization JWT, two-user/two-clinic API acceptance, and membership revocation are NOT VERIFIED.
- Current Next.js APIs still lack Auth SDK/session and tenant-context integration; current owner-backed Neon adapter must not be used for clinic-scoped production requests. PR #26 is not safe to merge as a multi-tenant release yet.
- Preview branch `br-delicate-dream-b4qejk3w` auto-expires 2026-12-20 23:40:40 UTC.
- Vercel owner-team access, backup/restore, clinic approval and Egyptian privacy/legal signoff remain open.

**Next order:** integrate Managed Better Auth; add clinic/membership selection; tenant-scope all API and webhook paths; move to authenticated JWT/Data API or another RLS-enforced non-owner path; run two-clinic live Preview acceptance; verify backup/restore; obtain clinic/legal approval. Do not merge/deploy or write Production until all gates pass.

Estimated remaining engineering: **12-24 active hours** after the local schema/auth foundation and restored Vercel access. External approvals are not included.

---

# NileCare — Launch Gates and Closure Runbook

**Status:** operational guide only. No production deployment, database writes, real patient submissions, social posts, or provider calls were performed.

**Current audit supersedes historical snapshot below (2026-12-07):** repository `main` is `325d7ae28716f512e54dad4348bc119e84adf492`; GitHub Actions run #191 on that exact SHA completed SUCCESS. The local hardening candidate passes 59/59 source checks, PGlite 31/31, local patient-intake and closer HTTP integrations, production demo guards, TypeScript, webpack build, clean `npm ci`, and moderate-level dependency audit (0 vulnerabilities). The candidate remains uncommitted/unpushed. Vercel project access is blocked by account/team mismatch; Neon production is unprotected, has only the owner DB role, no RLS policies or scheduled snapshots, and no verified app-to-Vercel path. Issue #16 remains open for tenant-boundary decision. Clinic and legal approvals are absent. Older historical details below are not current deployment evidence.

## Executive decision

Use a **private, non-production verification path first**. Do not call NileCare launch-ready until persistence, access control, legal review, and clinic-partner evidence are proven.

### Facts verified in the repository

- Current main commit after PR #25: `325d7ae28716f512e54dad4348bc119e84adf492`. GitHub Actions run #191 on this exact SHA completed SUCCESS, including the isolated PGlite persistence/access-control suite. PR #17 is merged; PR #25 added the launch-gates and closure runbook.
- The public lead handler exists at `nilecare-landing/app/api/lead/route.ts`; persistence is implemented in `nilecare-landing/lib/supabase.ts` and defaults to Neon unless `NILECARE_PERSISTENCE_PROVIDER=supabase`.
- The current schema alignment file is **`supabase/003_patient_inquiry.sql`**. It alters `public.leads`; it does **not** create a `patient_inquiries` table. Do not run a command copied from an old handover that points to `supabase/migrations/003_patient_inquiry.sql` or test `patient_inquiries` until the actual schema is deliberately changed and reviewed.
- The current main branch does not contain the reported new Admin/Auth files at their expected paths (`app/admin/page.tsx`, `auth.ts`, `middleware.ts`, `lib/admin-guard.ts`, `app/api/admin/leads/route.ts`). Do not treat the Admin dashboard or login as deployed functionality.
- PR #17 is merged to main. Its PGlite persistence/permission suite is now wired into `.github/workflows/ci.yml` and passed on exact PR head (CI #172). This remains isolated evidence, not proof against the real Neon database or deployed Vercel app.

## Gate 1 — Neon database (non-production first)

1. Sign in to Neon using the project owner's account and create a **separate test project** for NileCare. Choose the region closest to the intended application deployment.
2. In the Neon dashboard, open **Connect** and copy the pooled connection string for the application. Store it locally as `DATABASE_URL`. Copy the direct/unpooled connection string as `DIRECT_URL` only if an administrative migration workflow actually uses it. Keep both values secret; never paste them into chat, issues, or commits.
3. Confirm the schema in the test project before applying anything. The checked-in migrations are under `supabase/`, not `supabase/migrations/`. Review `supabase/001_nilecare_core.sql`, `supabase/002_production_hardening.sql`, and `supabase/003_patient_inquiry.sql` in order against the test database.
4. Only after confirming the target is the **test** database and the SQL matches that schema, run the repository's actual migration path, for example:
   ```bash
   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f supabase/003_patient_inquiry.sql
   ```
   Do not execute this on production as a shortcut. The migration is currently designed around `public.leads`, not `patient_inquiries`.
5. Verify table and column names first, then run a synthetic test lead through the actual route and read it back using the same test database. Confirm a second fresh connection can read the row, and that a failed write is never reported as success. Use only synthetic data—no real patient details.
6. Record the migration result, schema version, and test evidence without recording credentials or patient data.

**Pass condition:** a test-only lead persists and can be read after reconnect; invalid/failed requests write no row; no public response reveals database internals. This is not production proof.

## Gate 2 — Vercel environment and protection

1. Open Vercel Dashboard → the NileCare project → **Settings → Environment Variables**.
2. Add values only after their corresponding implementation exists. Use **Preview** first. Never enter placeholder or invented credentials.
3. Database variables:
   - `DATABASE_URL`: pooled Neon connection string for the matching environment.
   - `DATABASE_URL_UNPOOLED` / `DIRECT_URL`: only if the code or migration workflow actually consumes them; they are not substitutes for `DATABASE_URL`.
4. Authentication variables:
   - `AUTH_SECRET`: generate locally with `openssl rand -base64 32`; do not send the output to chat or commit it.
   - `ADMIN_EMAILS`: comma-separated, explicitly authorized admin email addresses.
   - `AUTH_URL`: the canonical app URL only if the chosen Auth.js setup requires it.
5. Important: the current main branch does not yet contain the expected Auth.js implementation and does not declare `next-auth` in `nilecare-landing/package.json`. Adding these variables alone will **not** create secure admin authentication. Do not expose an admin route until authentication and server-side authorization tests exist.
6. Leave Vercel Deployment Protection / SSO enabled during Preview verification. This may prevent public external testers from opening Preview; do not disable it just to make a test pass. Public launch requires an explicit protection plan and approved domain.
7. After a Preview deployment, verify build logs, the readiness endpoint with its required internal secret (never expose that secret in a browser URL), and the lead flow in the isolated test environment. Do not deploy to Production as part of this runbook.

## Gate 3 — Email notification (Resend; optional until configured)

1. Create or access the owner's Resend account.
2. Verify a sending domain in Resend before production sending. Create an API key with the narrowest available permissions.
3. Store it as `RESEND_API_KEY` in Vercel Preview and set `LEADS_TO_EMAIL` to the approved recipient address. Do not commit either value.
4. Add the official `resend` package only as part of a reviewed code change, then send notifications server-side after a lead is successfully persisted. Do not send the full patient message or sensitive medical information in email; send only the minimum necessary reference and a link to an authenticated dashboard.
5. Add tests for provider errors, no-secret fail-closed behavior, and ensuring an email failure does not falsely claim the lead was not saved. Test with a verified test recipient before any real recipient.

Illustrative server-side pattern (not integrated into the current app):
```ts
import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY;
const recipient = process.env.LEADS_TO_EMAIL;
if (!apiKey || !recipient) {
  // Mark notification as not configured; do not fabricate a successful send.
} else {
  const resend = new Resend(apiKey);
  // Send only a minimal notification after persistence succeeds.
  // Keep message content free of sensitive health details.
}
```

## Gate 4 — WhatsApp and Meta (Phase 2, not required for initial email-only intake)

When ready, use the official Meta Business/Developers accounts owned by the business:
- WhatsApp Business Account ID (`WABA_ID`)
- Phone Number ID (`PHONE_NUMBER_ID`)
- WhatsApp access token (`WHATSAPP_ACCESS_TOKEN`) with the minimum required permissions
- Webhook app secret / verification token, stored as server-side secrets
- Approved Facebook Page ID and Page access token, plus the supported Graph API version

Do not assume an old Page ID is correct, and do not create a replacement Page or connect Instagram without the owner's explicit brand/account decision. Verify Page ownership, Instagram account ownership, required business verification, webhook signature validation, duplicate event handling, and opt-out/consent behavior in a test setup first. Never commit permanent tokens.

**Initial release decision:** Meta/WhatsApp can remain deferred if the approved initial product is an email-notified lead intake. This does not waive database, access-control, privacy, legal, or clinic-partner gates.

## Gate 5 — Clinic offer data

Only use a real, current clinic offer document approved by the clinic. A human reviewer should transcribe, then verify:
- Clinic legal/display name and evidence of authorization
- Included services and explicit exclusions
- Price, currency, taxes/fees, and validity dates
- Delivery/appointment timing and geographic eligibility
- Cancellation/refund policy
- Any required disclaimers and contact details

Keep unknown fields empty and mark them blocked. Do not invent a clinic, price, medical outcome, credential, or offer. Do not represent a clinic-specific offer or accept clinic-linked commercial payment until partner approval and legal review are documented.

## Gate 6 — Brand and content approvals

The provisional brand remains **PROVISIONAL**, not approved final identity. Keep all 80 drafts as drafts until review. For each of the 30 posts in the approval sheet, record reviewer, date, and decision; check:
1. Does it state a price or discount?
2. Does it name or imply a specific clinic?
3. Does it promise a medical result?
4. Does it diagnose or recommend treatment?
5. Does it use before/after imagery or claims?
6. Is it clearly described as coordination/information rather than a medical provider?
7. Is the call to action neutral, accurate, and consent-aware?

Reject or escalate any unsupported medical claim, unapproved offer, misleading result, or identifiable patient content without documented consent. No posts are published by this runbook.

## Gate 7 — Final closure report

### A. Proven by repository evidence
- Latest main commit and successful CI run linked above.
- Lead API and persistence adapter exist.
- Current readiness logic explicitly gates MVP on persistence, webhook secret, legal review, and clinic-partner approval.
- PR #17 is merged; the public lead endpoint now redacts provider/database failure details, and the isolated PGlite persistence/permission suite runs in CI (exact PR-head CI #172 passed).

### B. Written but not proven live
- PGlite persistence round-trip tests are now part of main CI via PR #17; they still do not prove the live Neon database.
- Any Admin UI/Auth bundle described in prior handovers but absent from the audited main paths.
- Email/Meta/WhatsApp integrations until credentials and provider-side test evidence exist.

### C. Configuration still needed
- Owner-controlled Neon test database and verified schema.
- Matching Vercel Preview environment variables, added only when code consumes them.
- Auth implementation and allowlist tests before any admin data route is exposed.
- Resend domain/key/recipient if email notifications are selected.
- Official Meta/WhatsApp account configuration only for Phase 2.

### D. Blocks launch
- No verified end-to-end deployed save → reconnect → read-back against the intended database.
- Admin/Auth implementation is not present at the expected paths on main.
- Legal review and clinic partner approval must be evidenced before launch under the current readiness logic.
- A green CI or HTTP 200 homepage alone does not prove the lead journey is safe.

### E. Closure order
1. Re-run the post-merge main CI and verify the isolated PGlite suite; then provision a separate Neon test project for live save/read/reconnect acceptance.
2. Run tests in a clean environment and fix any failures before opening/updating a review PR.
3. Implement and test server-side Admin/Auth and lead-read authorization; do not ship a mock dashboard or fake leads.
4. Prove save/read/reconnect in a separate Neon test project.
5. Configure Vercel Preview and verify the complete flow behind existing protection.
6. Obtain documented legal and clinic-partner approval.
7. Only then request an explicit production launch decision. Email and Meta/WhatsApp can be phased according to the approved product scope.

## Safety record

No production deploy, merge to main, production DB write, credential creation, real patient submission, email send, WhatsApp send, Meta post, or clinic offer publication was performed while preparing this guide.
