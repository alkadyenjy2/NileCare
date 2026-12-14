import assert from "node:assert/strict";

const base = process.env.NILECARE_TEST_BASE_URL || "http://localhost:3015";
const health = await fetch(base + "/api/health");
assert.equal(health.status, 503);
const healthBody = await health.json();
assert.equal(healthBody.persistence.provider, "supabase");
assert.equal(healthBody.persistence.ready, false);
assert.equal(healthBody.persistence.status, "PERSISTENCE_PROVIDER_UNAVAILABLE");

const readiness = await fetch(base + "/api/readiness", {
  headers: { "x-nilecare-internal-secret": "nilecare-test-secret" },
});
assert.equal(readiness.status, 200);
const readinessBody = await readiness.json();
assert.equal(readinessBody.persistence.provider, "supabase");
assert.equal(readinessBody.persistence.ready, false);
assert.equal(readinessBody.persistence.status, "PERSISTENCE_PROVIDER_UNAVAILABLE");
assert.equal(readinessBody.mvp_launch_ready, false);

console.log("NILECARE_SUPABASE_LIVE_READINESS_INTEGRATION=PASS (health 503, readiness fail-closed)");
