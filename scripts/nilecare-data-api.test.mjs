import assert from "node:assert/strict";
import {
  activeOrganizationIdFromJwt,
  getRequestTenantContext,
  isNeonServicePairConfigured,
  neonDataApiInsert,
  neonDataApiLeadExists,
  neonDataApiProbe,
} from "../nilecare-landing/lib/auth/data-api.mjs";

const orgA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const orgB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const leadId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const jwtFor = (org) => `header.${Buffer.from(JSON.stringify({
  sub: "11111111-1111-4111-8111-111111111111",
  ...(org ? { o: { id: org, slug: "clinic", role: "owner" } } : {}),
})).toString("base64url")}.signature`;
const dataApiUrl = "https://ep-probe.apirest.c-6.us-east-2.aws.neon.tech/neondb/rest/v1";
const authBaseUrl = "https://ep-probe.neonauth.c-6.us-east-2.aws.neon.tech/neondb/auth";
const env = { NEON_DATA_API_URL: dataApiUrl, NEON_AUTH_BASE_URL: authBaseUrl, NEON_AUTH_COOKIE_SECRET: "x".repeat(32) };
const requestA = new Request("https://nilecare.example/api/offer", { headers: { cookie: "session=clinic-a" } });
const requestB = new Request("https://nilecare.example/api/offer", { headers: { cookie: "session=clinic-b" } });

assert.equal(isNeonServicePairConfigured(dataApiUrl, authBaseUrl), true);
assert.equal(isNeonServicePairConfigured(dataApiUrl, "https://other.neonauth.c-6.us-east-2.aws.neon.tech/neondb/auth"), false);
console.log("PASS Data API and Auth URLs must target the same Neon branch");

const authFetch = async (url, init = {}) => {
  assert.match(String(url), /\/get-session$/);
  assert.equal(new Headers(init.headers).get("origin"), "https://nilecare.example");
  const cookie = new Headers(init.headers).get("cookie");
  return new Response(null, {
    status: 200,
    headers: { "set-auth-jwt": cookie === "session=clinic-a" ? jwtFor(orgA) : jwtFor(orgB) },
  });
};
const contextA = await getRequestTenantContext(requestA, env, authFetch);
const contextB = await getRequestTenantContext(requestB, env, authFetch);
assert.equal(contextA?.tenantId, orgA);
assert.equal(contextB?.tenantId, orgB);
assert.notEqual(contextA?.jwt, contextB?.jwt, "server requests must not reuse another request's cached session");
console.log("PASS each request cookie resolves its own JWT without cross-request session-cache reuse");

let authCalls = 0;
const noCookie = await getRequestTenantContext(new Request("https://nilecare.example/api/offer"), env, async () => {
  authCalls += 1;
  throw new Error("must not call Auth without a cookie");
});
assert.equal(noCookie, null);
assert.equal(authCalls, 0);
console.log("PASS missing session cookie fails closed without an Auth request");

const noOrg = await getRequestTenantContext(requestA, env, async () => new Response(null, {
  status: 200, headers: { "set-auth-jwt": jwtFor(null) },
}));
assert.equal(noOrg, null);
assert.equal(activeOrganizationIdFromJwt(jwtFor(null)), null);
console.log("PASS a session without active organization fails closed");

const missingJwt = await getRequestTenantContext(requestA, env, async () => new Response("{}", { status: 200 }));
assert.equal(missingJwt, null);
const unauthorized = await getRequestTenantContext(requestA, env, async () => new Response("unauthorized", { status: 401 }));
assert.equal(unauthorized, null);
console.log("PASS missing or unauthorized Auth JWT fails closed");

let insertSeen;
const insert = await neonDataApiInsert({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, table: "leads",
  data: { full_name: "Synthetic", email: "test@example.test" },
  fetchImpl: async (url, init = {}) => {
    insertSeen = { url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) };
    return new Response(JSON.stringify([{ id: leadId, tenant_id: orgA }]), { status: 201, headers: { "content-type": "application/json" } });
  },
});
assert.equal(insert.ok, true);
assert.equal(insert.duplicate, false);
assert.equal(insert.data.id, leadId);
assert.equal(insertSeen.headers.get("authorization"), `Bearer ${jwtFor(orgA)}`);
assert.equal(insertSeen.headers.get("prefer"), "return=representation");
assert.equal(insertSeen.body.tenant_id, orgA);
console.log("PASS Data API insert uses Bearer JWT and server-derived tenant_id");

const untrustedTenant = await neonDataApiInsert({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, table: "leads",
  data: { tenant_id: orgB, full_name: "Synthetic" },
  fetchImpl: async () => { throw new Error("must not call provider"); },
});
assert.equal(untrustedTenant.status, "UNTRUSTED_TENANT_ID");
console.log("PASS client-supplied tenant_id is rejected");

const wrongTenant = await neonDataApiInsert({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgB, table: "leads",
  data: { full_name: "Synthetic" },
  fetchImpl: async () => { throw new Error("must not call provider"); },
});
assert.equal(wrongTenant.status, "BLOCKED_TENANT_AUTH_REQUIRED");
console.log("PASS mismatched JWT organization and tenant_id fail closed");

for (const invalid of [null, "", "not-a-jwt", `a.${Buffer.from(JSON.stringify({ sub: "user" })).toString("base64url")}.c`]) {
  const result = await neonDataApiInsert({
    dataApiUrl, jwt: invalid, tenantId: orgA, table: "leads", data: { full_name: "Synthetic" },
    fetchImpl: async () => { throw new Error("must not call provider"); },
  });
  assert.equal(result.ok, false);
}
console.log("PASS missing, malformed or organization-less JWT fails closed");

const badEndpoint = await neonDataApiInsert({
  dataApiUrl: "http://example.test/rest/v1", jwt: jwtFor(orgA), tenantId: orgA, table: "leads",
  data: { full_name: "Synthetic" }, fetchImpl: async () => { throw new Error("must not call provider"); },
});
assert.equal(badEndpoint.status, "BLOCKED_DATA_API_NOT_CONFIGURED");
console.log("PASS non-HTTPS Data API endpoint fails closed");

const duplicate = await neonDataApiInsert({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, table: "payment_events", data: { provider_event_id: "event-1" },
  fetchImpl: async () => new Response("duplicate", { status: 409 }),
});
assert.deepEqual(duplicate, { ok: true, duplicate: true });
console.log("PASS Data API unique conflicts preserve webhook idempotency");

const providerFailure = await neonDataApiInsert({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, table: "leads", data: { full_name: "Synthetic" },
  fetchImpl: async () => new Response("database internals", { status: 403 }),
});
assert.equal(providerFailure.status, "PERSISTENCE_PROVIDER_ERROR");
assert.equal(providerFailure.provider_status, 403);
assert.equal("detail" in providerFailure, false);
console.log("PASS Data API errors fail closed without exposing provider response text");

const ownedLead = await neonDataApiLeadExists({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, leadId,
  fetchImpl: async (url, init = {}) => {
    assert.equal(new Headers(init.headers).get("authorization"), `Bearer ${jwtFor(orgA)}`);
    assert.match(String(url), /id=eq\.cccccccc-cccc-4ccc-8ccc-cccccccccccc/);
    return new Response(JSON.stringify([{ id: leadId }]), { status: 200, headers: { "content-type": "application/json" } });
  },
});
assert.deepEqual(ownedLead, { ok: true, exists: true });
const foreignLead = await neonDataApiLeadExists({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, leadId,
  fetchImpl: async () => new Response("[]", { status: 200 }),
});
assert.deepEqual(foreignLead, { ok: true, exists: false });
const invalidLead = await neonDataApiLeadExists({
  dataApiUrl, jwt: jwtFor(orgA), tenantId: orgA, leadId: "not-a-uuid",
  fetchImpl: async () => { throw new Error("must not call provider"); },
});
assert.equal(invalidLead.status, "INVALID_LEAD_REFERENCE");
console.log("PASS payment reference is scoped to a lead visible in the active clinic");

const probeFetch = async (url, init = {}) => {
  if (String(url).endsWith("/get-session")) return new Response(null, { status: 200, headers: { "set-auth-jwt": jwtFor(orgA) } });
  assert.equal(new Headers(init.headers).get("authorization"), `Bearer ${jwtFor(orgA)}`);
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};
const probe = await neonDataApiProbe(requestA, env, probeFetch);
assert.equal(probe.ready, true);
assert.equal(probe.database, "neon_data_api");
console.log("PASS readiness probes authenticated Data API with a read-only request");

const noSecretProbe = await neonDataApiProbe(requestA, { ...env, NEON_AUTH_COOKIE_SECRET: "" }, async () => {
  throw new Error("must not call provider");
});
assert.equal(noSecretProbe.status, "BLOCKED_NEON_AUTH_NOT_CONFIGURED");
const noSessionProbe = await neonDataApiProbe(new Request("https://nilecare.example/api/readiness"), env, async () => {
  throw new Error("must not call provider");
});
assert.equal(noSessionProbe.status, "BLOCKED_TENANT_CONTEXT_REQUIRED");
console.log("PASS readiness stays blocked without auth secret or active clinic session");

console.log("NILECARE_DATA_API_AUTH=14/14 PASS");
