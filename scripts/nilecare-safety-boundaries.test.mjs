import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(join(root, path), "utf8");
const [closer, intake, sqlite, health, supabase, readiness, readinessRoute] = await Promise.all([
  read("nilecare-landing/app/api/closer/dry-run/route.ts"),
  read("nilecare-landing/app/api/patient-intake/route.ts"),
  read("nilecare-landing/lib/sqlite.ts"),
  read("nilecare-landing/app/api/health/route.ts"),
  read("nilecare-landing/lib/supabase.ts"),
  read("nilecare-landing/lib/readiness.ts"),
  read("nilecare-landing/app/api/readiness/route.ts"),
]);

assert.match(closer, /NODE_ENV\s*===\s*["']production["']/,
  "closer dry-run must be disabled in production");
assert.match(closer, /localhost|127\.0\.0\.1/,
  "closer dry-run must be bound to localhost");
assert.match(closer, /MAX_BODY_BYTES/,
  "closer dry-run must enforce a bounded request body");
assert.match(intake, /getReader\(\)/,
  "patient intake must enforce its body limit while streaming");
assert.doesNotMatch(intake, /request\.text\(\)/,
  "patient intake must not buffer an unbounded request before checking its size");
assert.match(sqlite, /NODE_ENV\s*!==\s*["']production["']/,
  "SQLite persistence must fail closed in production");
assert.ok(sqlite.includes('resolve(process.cwd(), "..", "Data", "nilecare.sqlite")'),
  "SQLite default path must be the worktree-local Data directory");
assert.match(health, /supabaseHealthCheck/,
  "Supabase health must use the provider health probe");
assert.ok(!health.includes("Boolean(process.env.SUPABASE_URL"),
  "Supabase health must not rely on configuration presence alone");
assert.match(supabase, /probeSupabaseHealth/,
  "Supabase adapter must expose the actual provider probe");
assert.match(readiness, /resolveProductionPersistence/,
  "production readiness must resolve a provider-specific health result");
assert.match(readiness, /neonDataApiProbe/, "Neon readiness must use an authenticated Data API probe");
assert.doesNotMatch(readiness, /neonHealthCheck/, "owner-backed SQL health must not satisfy application persistence readiness");
assert.match(readiness, /BLOCKED_TENANT_DATA_API_REQUIRED/, "legacy Supabase service-role persistence must remain blocked for tenant data");
assert.doesNotMatch(readiness, /isPersistenceConfigured/,
  "production readiness must not equate configured variables with live connectivity");
assert.match(readinessRoute, /await productionReadiness/,
  "readiness API must await the provider health probe");

console.log("NILECARE_SAFETY_BOUNDARIES=15/15 PASS");
