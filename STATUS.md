# CURRENT OVERRIDE — 2026-12-14 (supersedes historical snapshots below)

**Owner decision:** Multi-clinic / multi-tenant SaaS. Patient → Central NileCare Intake → platform assignment → clinic tenant. Patient/client never supplies tenant_id.
**GitHub:** [PR #26](https://github.com/alkadyenjy2/NileCare/pull/26) remains OPEN / DRAFT / UNMERGED. Branch `audit/nilecare-hardening-20261206`, HEAD `5f17c7502ef7e8b44677adb0a7d60021f32a9541`. GitHub CI run #202 (`49006720326`) and Neon branch automation #79 (`49006720265`) completed SUCCESS; Vercel commit status SUCCESS (Preview status only). These are existing hosted results, not a new run in this audit.
**Local verification on 2026-12-14:** `npm test` PASS: source 59/59, request-body 3/3, safety 15/15, persistence policy 10/10, Supabase health 4/4, multi-tenant isolation 8/8, auth config 7/7, platform-admin allowlist 4/4, clinic-creation guard 2/2, Data API auth 14/14, central intake 8/8; Closer dry-run and Patient Intake tests PASS. TypeScript `npx tsc --noEmit` PASS; `npm audit --audit-level=moderate` PASS with 0 vulnerabilities. Next.js production build is still running; its exit result is not yet verified.
**Implemented app foundation:** Neon Auth server integration, sign-in/sign-out, authenticated dashboard, clinic listing/active-clinic selection, platform-admin allowlisted clinic creation, and JWT/Data API auth helpers are present in the worktree. Patient Intake route remains localhost-only synthetic demo and denies production traffic. Central queue operator UI and a production central-intake API route are not present/verified.
**Neon Preview:** `silent-brook-86416006` branch `preview/pr-26` (`br-delicate-dream-b4qejk3w`) is READY; Neon Auth organization table and `auth.user_id()` / `auth.organization_id()` exist; migration 004 schema is present. Read-only query confirms `central_patient_intakes`, `nilecare_platform_admins`, and `central_patient_intake_events` are ABSENT. Migration 005 is in GitHub but NOT applied to Preview. Separate project `nilecare-isolated-test` lacks Neon Auth schema and is not a valid target for migration 005.
**Production boundary:** No production migration, database write, merge, or deployment was performed. This audit did not alter Production.
**Open release gates:** validate migration 005 on a safe Neon Auth-enabled disposable branch; provision and verify platform-admin UUID mapping; implement central queue/operator assignment UI and secure API; prove real two-user/two-clinic synthetic Preview acceptance; verify Vercel project settings/environment and backup/restore; obtain clinic/controller and Egyptian privacy-counsel approvals. No real patient data.
**Release decision:** RELEASE HOLD — NOT PRODUCTION READY.

---

# NileCare — Current Execution Status

**Last audited:** 2026-12-07
**Release decision:** RELEASE HOLD — NOT PRODUCTION READY
**Canonical repository:** https://github.com/alkadyenjy2/NileCare
**Current GitHub main:** `325d7ae28716f512e54dad4348bc119e84adf492`
**Current audit worktree:** `audit/nilecare-hardening-20261206`, based on current main; local changes are uncommitted and not deployed.

## 1. Verified GitHub baseline

- GitHub Actions run #191 for current main completed successfully: npm ci, critical-level npm audit, TypeScript, Next.js build, repository tests, self-check, isolated PGlite persistence/access-control tests.
- PR #17 is merged. The public lead endpoint returns a minimized provider-error response rather than exposing database error details.
- The PGlite suite validates synthetic save/read/reopen, rejected writes, webhook signature/idempotency behavior, internal endpoint authorization, RLS and role grants against a disposable in-process database. It does not prove the live Vercel-to-Neon path.
- PR #25 added the current launch-gates and closure runbook: `docs/LAUNCH_GATES_AND_CLOSURE_RUNBOOK.md`.

## 2. Current local hardening worktree

This work is isolated on `audit/nilecare-hardening-20261206`; no commit, push, merge, deployment, production DB write, or external message was made.

### Implemented and locally verified in this worktree

- Local-only, synthetic Patient Intake API and form; real/non-demo payloads are rejected. Production requests are denied.
- Local Closer dry-run adapter records four synthetic events, reads them back, and never calls a dialer or messaging provider.
- SQLite demo persistence is separated into isolated local files. SQLite is explicitly not accepted as production persistence.
- Production readiness now performs a live probe against the selected provider (Neon or Supabase) rather than treating configured environment variables as proof of connectivity.
- Supabase health uses a read-only PostgREST root request and fails closed on missing configuration, HTTP errors, and network failures.
- Removed automatic deletion of intake records during database initialization. No approved retention/deletion schedule exists; do not use this demo for real personal or health data.
- Pinned exact dependencies: Next.js 16.5.0, React/React DOM 19.3.0, TypeScript 7.0.2, @types/node 26.6.2, and @types/react 19.3.0; clean npm ci and npm ls now pass without invalid version specs.

### Local verification evidence

| Check | Result |
|---|---|
| Existing source suite | PASS — 59/59 |
| Request-body tests | PASS — 3/3 |
| Closer dry-run source test | PASS |
| Patient-intake source test | PASS |
| Safety boundary tests | PASS — 15/15 |
| Production persistence policy | PASS — 10/10 |
| Supabase health probe unit tests | PASS — 4/4 |
| Isolated PGlite persistence roundtrip | PASS — 31/31, synthetic DB close/reopen, webhook/idempotency and access controls |
| Clean npm ci | PASS — 28 packages in separate temp dir, exact lock versions reproduced |
| Patient Intake HTTP integration | PASS — synthetic 201, invalid/sensitive/real-data rejection, host/origin 403, oversized 413, SQLite readback |
| Closer HTTP integration | PASS — 201, unsafe payload 400, host/origin 403, oversized 413, SQLite readback 4/4 |
| Production demo guards | PASS — Patient Intake 403, Closer 403, SQLite readiness false |
| Production build | PASS — Next.js 16.5.0 with webpack, TypeScript passed, 10/10 static pages, exit code 0 |
| Dependency audit | PASS — `npm audit --audit-level=moderate`, 0 vulnerabilities on the clean-installed candidate lockfile |

**Build environment note (2026-12-07):** the hardening worktree still uses a junction to the base worktree's `node_modules`; the Next.js 16.5.0 webpack production build passed. A separate clean directory completed `npm ci` successfully (28 packages), resolved Next 16.5.0 / React 19.3.0, and `npm audit --audit-level=moderate` found 0 vulnerabilities. Turbopack dev failed only because the junction is outside its workspace root; the same local HTTP acceptance tests passed with the webpack dev server.

## 3. Production systems — verified vs unverified

- **Vercel:** connected user `alkadyenjy2@gmail.com` belongs only to team `team_LRradqUlfjohn5zytBXIzTHV`; local `.vercel/project.json` links NileCare project `prj_A7YTw76aTXtckdEJ7RR2dc1CWJnz` to `team_KqtwpWtWj870womztMhsnVcO`. Project lookup returned 403 and both team authorization attempts returned 404. NileCare project settings, environment variable names, deployments, and live health remain NOT VERIFIED until the owning Vercel identity/team is connected.
- **Public URL:** `https://nilecare-rose.vercel.app` is known from repository context, but current production health is NOT VERIFIED.
- **Neon:** project `silent-brook-86416006` is ACTIVE_HEALTHY. Production branch is READY but unprotected; Neon Free plan rejects branch protection. `passwordless_access=true`; only `neondb_owner` role exists; all five public tables have RLS enabled but not forced, no policies, and grants only to the owner role. Fresh read-only counts on 2026-12-07 show zero rows in all five tables. One manual snapshot exists (2026-12-05), snapshot schedule is empty, history retention is 6 hours, and Neon Auth is not enabled. This does not prove Vercel app connectivity.
- **Neon plan:** Free tier; no production SLA/compliance features. HIPAA mode is false; do not claim HIPAA compliance.
- **Supabase:** no NileCare Supabase project is connected. The Supabase health probe is unit/runtime-tested with synthetic local responses, not a live NileCare Supabase project.
- **External providers:** local `.env.local` key-only audit shows no `DATABASE_URL`, Resend, Paymob, WhatsApp, or Meta credentials; local `NILECARE_PERSISTENCE_PROVIDER` and `NILECARE_WEBHOOK_SECRET` keys are present (values were not read). Vercel environment state is NOT VERIFIED. Do not reuse unrelated accounts.

## 4. Product scope still missing

- Authenticated operator/admin dashboard and server-side lead queue.
- Role-based authorization and least-privilege database roles for the actual app.
- Tenant isolation decision and corresponding schema/policies/tests; GitHub issue #16 remains open.
- Real clinic partner/service scope, signed offer and payment/refund authority. The legal directory contains only four draft Markdown templates plus README; no signed clinic agreement or approved commercial terms were found.
- Content bank contains 80 drafts with `approved=false`; `posts.json` is `BLOCKED_SOURCE_MISSING` with expected_count 80. No raster image assets were found in the project; brand kit/logo remain provisional. Social publishing is not approved and is not part of the minimum intake MVP.
- Approved Arabic privacy notice, purpose-specific lawful basis/consent, retention/deletion process, processor/hosting inventory, and cross-border transfer review.
- Vercel Preview environment and synthetic app-to-Neon write/read/reconnect acceptance.
- Email notification workflow; outbound WhatsApp, Meta publishing, and AI processing remain disabled/deferred.

## 5. Mandatory external gates

1. Vercel owner must connect the account/team that owns project `prj_A7YTw76aTXtckdEJ7RR2dc1CWJnz`; the current connected user only sees `team_LRradqUlfjohn5zytBXIzTHV`.
2. GitHub owner must install the ChatGPT Codex Connector on owner account `alkadyenjy2` and grant access to the NileCare repository; the current connected GitHub profile has no app installations and only public read access.
3. Product owner must decide single-tenant NileCare vs multi-tenant clinic platform before issue #16 can close.
4. Egyptian privacy counsel and the clinic/controller must complete and sign the approval worksheets. Templates are not approvals or legal advice.
5. A clinic representative must approve service scope, pricing, refund/payment rules, data-sharing schedule, and authorized operational owner.
6. GitHub owner must configure main branch protection and required checks; the current connector cannot administer this setting.

## 6. Safe operating boundary

- Synthetic/local demo only; no real patient data.
- No outbound calls, email, WhatsApp, Meta posts, payment collection, production deployment, or production data writes.
- Do not enable a production release based only on green local tests, GitHub CI, or a homepage response.
- Keep RELEASE HOLD until live Preview persistence, access control, legal and clinic evidence, and independent acceptance are proven.

## 7. Next execution order

1. Finish reviewing the main-based patch and current docs; preserve all existing main changes.
2. Reconcile and independently verify the patch; then prepare a reviewable PR only after explicit approval to publish the branch.
3. Resolve Vercel team access and prove Preview-to-Neon synthetic save/read/reconnect.
4. Implement authenticated operator workflow and least-privilege roles under TDD.
5. Resolve tenant scope, legal/privacy/clinic approvals, then run independent release acceptance.

**No claim of production readiness is made in this file.**
