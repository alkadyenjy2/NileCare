# NileCare Multi-Clinic Architecture Decision

**Decision date:** 2026-12-07
**Decision:** Multi-tenant clinic SaaS — more than one clinic. Single-tenant is rejected.
**Release status:** RELEASE HOLD. This document records the target architecture and non-production proof; it is not production approval.

## 1. Tenant model

- One clinic maps to one Managed Better Auth Organization.
- Organization identity and membership are held in the Neon-managed `neon_auth.organization` and `neon_auth.member` tables.
- Users can belong to multiple clinics/organizations, subject to configured limits.
- Roles initially use Managed Better Auth's supported `owner`, `admin`, and `member` roles. Fine-grained custom permissions are not assumed.
- The active organization is a request context, not proof of authorization by itself. Database policy also verifies that the authenticated user is a current member of that organization.

## 2. Identity and authorization

- Preview feasibility uses Neon Managed Better Auth (Better Auth provider) plus the Organization plugin.
- Neon Data API is configured to validate Managed Better Auth JWTs.
- RLS uses verified JWT context exposed by `auth.user_id()` and `auth.organization_id()`.
- `public.nilecare_is_current_member(tenant_id)` checks the current user against `neon_auth.member` through a SECURITY DEFINER function with a fixed search_path. The function is executable by the authenticated role only.
- API request JSON must never determine the authorized tenant. Tenant context must come from the verified session/active organization; a client-supplied tenant ID is only a requested selector and must be checked against membership.
- Do not connect application requests as `neondb_owner`. Owner is for migrations/admin only; the authenticated Data API role is non-login and `BYPASSRLS=false`.

## 3. Tenant-owned tables

Migration `supabase/004_multi_tenant_isolation.sql` adds non-null `tenant_id` to:

- `leads`
- `lead_events`
- `clinic_offers`
- `payment_events`
- `whatsapp_messages`

It also:
- Enforces composite (tenant_id, lead_id) foreign keys for lead events and payment events.
- Changes event idempotency keys to be tenant-scoped.
- Adds tenant-leading indexes.
- Enables and forces RLS on all five tables.
- Adds one authenticated tenant policy per table, requiring active organization match and current membership.
- Grants CRUD to the authenticated role; anonymous role receives no table grants.

Adding `tenant_id NOT NULL` intentionally fails if legacy rows exist without an explicit clinic mapping. Do not backfill by guessing a clinic. A reviewed migration plan is required if any legacy rows appear.

## 4. Non-production proof completed

On isolated Neon branch `preview/pr-26` (`br-delicate-dream-b4qejk3w`), derived from Production and expiring automatically on 2026-12-20 23:40:40 UTC:

- Provisioned Managed Better Auth with Better Auth provider.
- Enabled Organization plugin (owner creator role; 10 organizations per user; 100 members per organization; invitation emails disabled).
- Email/password sign-in enabled, self-sign-up disabled, email verification required, OTP method, auto sign-in after verification disabled, password-reset session revocation enabled.
- Provisioned Neon Data API with Managed Better Auth JWT validation; default grants disabled, anonymous role set to `anon`, only `public` schema exposed, OpenAPI disabled, no CORS origins configured.
- Applied migration `004_multi_tenant_isolation.sql` only to this preview branch.
- Readback confirms all five tenant_id columns are NOT NULL; all five tables have RLS enabled + FORCE RLS and exactly one policy each.
- `authenticated` is non-login, non-superuser, `BYPASSRLS=false`. No anonymous table grants.
- No users, organizations, memberships, or application rows were created on the preview branch.
- A temporary preview-only login role created during inspection was revoked and dropped; readback confirms it is absent.
- Local PGlite isolation suite passes 8/8. It covers two clinics, tenant-scoped records across all five tables, cross-tenant reads/writes, membership mismatch, missing auth context, composite foreign-key isolation, forced RLS and no anonymous read grant.
- The test is wired into `npm test`.

## 5. Current limitations — do not merge as production-ready

- Managed Better Auth Organization plugin is documented by Neon as **Beta**. Live end-to-end authentication, active-organization JWT claims, invitations, revocation and two-real-user tests are not yet proven.
- The Next.js application does not yet integrate the Neon Auth SDK, login/session middleware, organization selector, or authenticated dashboard.
- Current public lead intake route and webhook adapters do not yet derive and persist a verified tenant context. They will fail against the new NOT NULL tenant schema until the API layer is updated.
- The current Neon insert adapter uses the owner connection path. It must be replaced with a verified JWT/Data API or another reviewed non-owner, RLS-enforced request path before merge.
- Preview auth has no trusted origins configured; local hostname allowance is for isolated development only. Production origins and cookie secret are not configured.
- Vercel owner-team access remains unavailable; Preview environment variables and app-to-Neon connection are NOT VERIFIED.
- No production schema, auth configuration, roles, credentials, or data were changed.

## 6. Next implementation sequence

1. Integrate Neon Auth server/client SDK and protected Next.js routes; keep self-sign-up disabled and require verified email.
2. Add clinic creation/selection and membership administration; verify server-side active-organization membership on every request.
3. Update lead intake, offers, payment webhooks, WhatsApp events, and all list/read/update/delete paths to carry tenant context from verified auth or trusted provider-to-clinic mapping.
4. Replace owner-backed application DB access with the authenticated JWT/Data API path or a separately reviewed non-owner role; ensure no request path can bypass RLS.
5. Extend tests to execute the actual app handlers against the preview branch with two real synthetic accounts in two organizations; test revocation and wrong-tenant IDs.
6. Add Preview environment variables after Vercel owner access is restored; verify save/read/reconnect, role, RLS and backup/restore.
7. Obtain clinic/controller and Egyptian privacy counsel approvals before production release.

## 7. Estimate

- Remaining engineering after this schema/auth foundation: approximately **12–24 active engineering hours**, assuming Vercel owner access is restored and no new integration defects appear.
- External clinic, privacy/legal, and account-owner approvals are calendar dependencies and are not included.
- No production deployment, merge, patient-data write, external message, or paid upgrade is authorized by this document.

## 8. Application authentication scaffold — 2026-12-07

The branch now also includes a first application-layer authentication scaffold:
- Neon Auth Next.js server handler at /api/auth/[...path].
- Email/password sign-in and sign-out UI/actions; public self-sign-up remains disabled by the Neon Auth branch configuration.
- Protected /dashboard page lists organizations and supports selecting the active clinic.
- Clinic creation is gated twice: the server action checks NILECARE_PLATFORM_ADMIN_EMAILS, and the dashboard hides the creation form for non-admins. An empty/unset allowlist denies clinic creation.
- Auth configuration fails closed unless the Auth base URL is HTTPS and the cookie secret is at least 32 characters.
- Local verification: full npm test passes, including 4/4 platform-admin allowlist tests and 2/2 clinic-creation guard tests; direct TypeScript compiler invocation passes; webpack production build passes; npm audit --audit-level=moderate reports 0 vulnerabilities.

This is a scaffold, not completed clinic onboarding or production authentication:
- No real users, organizations, memberships, or login sessions have been created on Preview.
- No invitation/member administration workflow is implemented yet.
- The existing lead intake, offer, Paymob, and WhatsApp persistence paths still use the prior owner-backed persistence adapter and do not yet derive tenant_id from a verified session or trusted clinic/provider mapping.
- The Vercel Preview environment still lacks verified owner access and configured NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET, and NILECARE_PLATFORM_ADMIN_EMAILS.
- Do not expose clinic creation until the platform-admin allowlist is configured by the project owner. Do not merge or deploy until actual app handlers are tenant-aware and tested with two authenticated clinic users.

## 9. Tenant-aware API persistence — 2026-12-12

The application persistence layer has now moved off the owner-backed SQL insert path:
- `nilecare-landing/lib/auth/data-api.mjs` resolves the request's own HttpOnly session cookie by calling the Managed Better Auth `/get-session` endpoint directly and reading its `set-auth-jwt` response header. It deliberately does not use the Neon SDK's module-global session cache in Node request handlers; the test suite proves two different request cookies resolve two different clinic JWTs.
- The `o.id` active-organization claim is used only to populate `tenant_id`; Neon Data API validates the JWT signature, and PostgreSQL RLS independently checks the active organization and current membership. A client-supplied `tenant_id`, mismatched tenant, missing session, or missing active organization is rejected.
- Tenant inserts are allowlisted to the five tenant-owned tables, use `Authorization: Bearer <JWT>`, preserve unique-conflict idempotency, and do not return provider error details.
- `lib/supabase.ts` routes Neon writes through the Data API. The owner-backed `neonInsert` implementation has been removed from `lib/neon.ts`; that file now exposes only a read-only SELECT health probe for infrastructure diagnostics. Legacy Supabase service-role writes are blocked for tenant-owned data.
- `/api/lead`, `/api/offer`, `/api/paymob/webhook`, and `/api/whatsapp/webhook` now pass their request context into persistence. Calls without a signed-in active-clinic session fail closed with a blocked status.
- `/api/paymob/intention` now requires an active-clinic JWT and verifies `special_reference` is a lead visible to that clinic before calling Paymob.
- The readiness endpoint now performs an authenticated, read-only Neon Data API query; an owner SQL connection alone can no longer make application persistence appear ready.

### Current blockers after this change
- Product decision (2026-12-12): NileCare receives patient inquiries centrally and assigns them to participating clinics; patients do not select a clinic or provide a tenant identifier. The current public lead form remains blocked because it has no safe central-intake persistence boundary yet. Do not bypass clinic RLS or use owner-backed writes as a shortcut.
- Paymob and WhatsApp provider callbacks do not carry a browser clinic session. Their writes remain blocked until a trusted provider-account/phone-number-to-clinic mapping is implemented and verified. HMAC/signature validation alone does not identify the clinic.
- Preview Data API readback is `active`, and Neon Auth/Data API URLs are paired to `preview/pr-26`; however, there are still no real Preview users, organizations, or memberships. No real authenticated Data API request or two-clinic application E2E has been run.
- Vercel owner-team access and Preview environment configuration remain blocked/unverified. Production remains RELEASE HOLD.

### Local verification to rerun before pushing this update
- `npm test` now includes `NILECARE_DATA_API_AUTH=14/14 PASS` and the existing 8/8 multi-clinic RLS suite.
- Direct local TypeScript check: `node_modules/.bin/tsc --noEmit`.
- Webpack production build, dependency audit, `git diff --check`, secret scan, and independent GitHub CI are still required for this new commit.

No merge, deployment, production write, patient-data creation, external message, provider payment action, or paid upgrade was performed.
- Live Neon readback on branch `br-delicate-dream-b4qejk3w` (`preview/pr-26`) confirms Data API status `active` at `https://ep-muddy-lake-b4h16ttv.apirest.c-6.us-east-2.aws.neon.tech/neondb/rest/v1` and Auth base URL `https://ep-muddy-lake-b4h16ttv.neonauth.c-6.us-east-2.aws.neon.tech/neondb/auth`; host/database pairing matches. Neon Auth currently has `trusted_origins=[]`, `allow_localhost=true`, public sign-up disabled, and email verification required. This is configuration evidence only; no authenticated clinic session exists yet.

### Central intake database slice - 2026-12-12
- Added `supabase/005_central_patient_intake.sql`: a platform-owned queue separate from tenant leads, an insert-only NOLOGIN database role behind a constrained SECURITY DEFINER submit function, and a separate NOLOGIN platform-admin executor for audited assignment. An append-only event table records assignment and transfer transitions with actor, clinic, and timestamp.
- The `anon` role can execute only the validated submit function; it has no direct table grants and cannot read the queue. Platform operators are mapped by verified Neon Auth user UUID in `nilecare_platform_admins`; the registry is not accessible to API roles.
- Clinics can read only inquiries assigned to their active organization. Clinic transfer is constrained to a lead with the same tenant, patient name, contact details, and service; the composite foreign key prevents cross-tenant linkage.
- `scripts/nilecare-central-intake.test.mjs` validates the migration, anonymous submit boundary, admin-only assignment, clinic isolation, and same-tenant transfer. It is included in the landing app `npm test` suite.
- NOT LIVE: no migration applied to Neon Preview/Production; no anonymous token retrieval/client flow, admin UUID provisioning, public API route, or admin assignment UI is enabled. Production intake remains disabled until legal/partner approval references and Preview auth are verified.
