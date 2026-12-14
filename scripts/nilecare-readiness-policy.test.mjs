import assert from "node:assert/strict";
import {
  isProductionPersistenceReady,
  resolveProductionPersistence,
} from "../nilecare-landing/lib/readiness-policy.ts";

assert.equal(
  isProductionPersistenceReady({ provider: "sqlite", nodeEnv: "development", configured: true }),
  false,
  "local SQLite must never satisfy production launch readiness",
);
assert.equal(
  isProductionPersistenceReady({ provider: "sqlite", nodeEnv: "production", configured: true }),
  false,
  "SQLite must remain non-production even if marked configured",
);
assert.equal(
  isProductionPersistenceReady({ provider: "neon", nodeEnv: "production", configured: true }),
  true,
  "configured Neon may satisfy the persistence gate in production",
);
assert.equal(
  isProductionPersistenceReady({ provider: "supabase", nodeEnv: "production", configured: true }),
  true,
  "configured Supabase may satisfy the persistence gate in production",
);
assert.equal(
  isProductionPersistenceReady({ provider: "neon", nodeEnv: "production", configured: false }),
  false,
  "missing provider configuration must keep the persistence gate closed",
);

const unavailableNeon = await resolveProductionPersistence({
  provider: "neon",
  nodeEnv: "production",
  probes: {
    neon: async () => ({ ready: false, status: "PERSISTENCE_PROVIDER_UNAVAILABLE" }),
    supabase: async () => ({ ready: true, database: "supabase", schema: "public" }),
    sqlite: () => ({ ready: true, database: "local", schema: "sqlite" }),
  },
});
assert.equal(unavailableNeon.ready, false, "a configured but unreachable Neon provider must fail readiness");
assert.equal(unavailableNeon.status, "PERSISTENCE_PROVIDER_UNAVAILABLE");

const healthyNeon = await resolveProductionPersistence({
  provider: "neon",
  nodeEnv: "production",
  probes: {
    neon: async () => ({ ready: true, database: "neondb", schema: "public" }),
    supabase: async () => ({ ready: false, status: "unused" }),
    sqlite: () => ({ ready: false, status: "unused" }),
  },
});
assert.equal(healthyNeon.ready, true);
assert.equal(healthyNeon.database, "neondb");

const unavailableSupabase = await resolveProductionPersistence({
  provider: "supabase",
  nodeEnv: "production",
  probes: {
    neon: async () => ({ ready: true }),
    supabase: async () => ({ ready: false, status: "PERSISTENCE_PROVIDER_ERROR" }),
    sqlite: () => ({ ready: true }),
  },
});
assert.equal(unavailableSupabase.ready, false, "Supabase readiness must use its live probe result");

const localSqlite = await resolveProductionPersistence({
  provider: "sqlite",
  nodeEnv: "production",
  probes: {
    neon: async () => ({ ready: false }),
    supabase: async () => ({ ready: false }),
    sqlite: () => ({ ready: true, database: "local", schema: "sqlite" }),
  },
});
assert.equal(localSqlite.ready, false, "SQLite must remain local-only in production");
assert.ok(localSqlite.missing.some((item) => item.includes("local-only")));

const developmentNeon = await resolveProductionPersistence({
  provider: "neon",
  nodeEnv: "development",
  probes: {
    neon: async () => ({ ready: true, database: "neondb", schema: "public" }),
    supabase: async () => ({ ready: false }),
    sqlite: () => ({ ready: false }),
  },
});
assert.equal(developmentNeon.ready, false, "development must not report production launch readiness");

console.log("NILECARE_PRODUCTION_PERSISTENCE_POLICY=10/10 PASS");
