import assert from "node:assert/strict";
import { probeSupabaseHealth } from "../nilecare-landing/lib/supabase-health.ts";

let missingFetchCalls = 0;
const missing = await probeSupabaseHealth({
  url: "",
  key: "",
  fetchImpl: async () => {
    missingFetchCalls += 1;
    return new Response(null, { status: 200 });
  },
});
assert.deepEqual(missing, { ready: false, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" });
assert.equal(missingFetchCalls, 0, "missing credentials must not trigger a provider request");

let requestedUrl = "";
let requestedInit;
const healthy = await probeSupabaseHealth({
  url: "https://nilecare-test.supabase.co/",
  key: "local-test-key",
  fetchImpl: async (url, init) => {
    requestedUrl = String(url);
    requestedInit = init;
    return new Response(null, { status: 200 });
  },
});
assert.deepEqual(healthy, { ready: true, database: "supabase", schema: "public" });
assert.equal(requestedUrl, "https://nilecare-test.supabase.co/rest/v1/");
assert.equal(requestedInit.method, "GET");
assert.equal(requestedInit.headers.apikey, "local-test-key");
assert.equal(requestedInit.headers.Authorization, "Bearer local-test-key");
assert.equal(requestedInit.cache, "no-store");

const denied = await probeSupabaseHealth({
  url: "https://nilecare-test.supabase.co",
  key: "invalid-test-key",
  fetchImpl: async () => new Response(null, { status: 401 }),
});
assert.deepEqual(denied, { ready: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: 401 });

const unavailable = await probeSupabaseHealth({
  url: "https://nilecare-test.supabase.co",
  key: "local-test-key",
  fetchImpl: async () => { throw new Error("network unavailable"); },
});
assert.deepEqual(unavailable, { ready: false, status: "PERSISTENCE_PROVIDER_UNAVAILABLE" });

console.log("NILECARE_SUPABASE_HEALTH_PROBE=4/4 PASS");
