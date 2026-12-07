import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isNeonAuthConfigured, isPlatformAdmin } from "../nilecare-landing/lib/auth/config.mjs";

const valid = {
  NEON_AUTH_BASE_URL: "https://ep-preview.neonauth.example.test/neondb/auth",
  NEON_AUTH_COOKIE_SECRET: "a".repeat(32),
};

assert.equal(isNeonAuthConfigured({}), false, "missing auth config fails closed");
assert.equal(isNeonAuthConfigured({ ...valid, NEON_AUTH_BASE_URL: "" }), false, "blank auth URL fails closed");
assert.equal(isNeonAuthConfigured({ ...valid, NEON_AUTH_BASE_URL: "http://auth.example.test" }), false, "non-HTTPS auth URL is rejected");
assert.equal(isNeonAuthConfigured({ ...valid, NEON_AUTH_BASE_URL: "not-a-url" }), false, "malformed auth URL is rejected");
assert.equal(isNeonAuthConfigured({ ...valid, NEON_AUTH_COOKIE_SECRET: "short" }), false, "short cookie secret is rejected");
assert.equal(isNeonAuthConfigured({ ...valid, NEON_AUTH_COOKIE_SECRET: "" }), false, "blank cookie secret is rejected");
assert.equal(isNeonAuthConfigured(valid), true, "valid HTTPS URL and 32-character secret enable auth");
console.log("NILECARE_AUTH_CONFIG=7/7 PASS");

assert.equal(isPlatformAdmin("owner@example.test", {}), false, "clinic creation is denied when no platform admin allowlist is configured");
assert.equal(isPlatformAdmin("owner@example.test", { NILECARE_PLATFORM_ADMIN_EMAILS: "" }), false, "blank platform admin allowlist denies clinic creation");
assert.equal(isPlatformAdmin("OWNER@example.test", { NILECARE_PLATFORM_ADMIN_EMAILS: " owner@example.test,other@example.test " }), true, "platform admin email matching is case-insensitive and trimmed");
assert.equal(isPlatformAdmin("staff@example.test", { NILECARE_PLATFORM_ADMIN_EMAILS: "owner@example.test" }), false, "ordinary clinic staff cannot create new clinics");
console.log("NILECARE_PLATFORM_ADMIN_ALLOWLIST=4/4 PASS");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const actions = readFileSync(join(root, "nilecare-landing/app/auth/actions.ts"), "utf8");
const dashboard = readFileSync(join(root, "nilecare-landing/app/dashboard/page.tsx"), "utf8");
assert.match(actions, /isPlatformAdmin\(session\.user\.email\)/, "server action enforces platform admin allowlist");
assert.match(dashboard, /canCreateClinic\s*&&\s*\([\s\S]*?<CreateClinicForm\s*\/>/, "dashboard hides clinic creation for non-admin users");
console.log("NILECARE_CLINIC_CREATION_GUARD=2/2 PASS");