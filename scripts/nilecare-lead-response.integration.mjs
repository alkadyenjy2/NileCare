import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

const base = process.env.NILECARE_TEST_BASE_URL || "http://127.0.0.1:3017";
const dbPath = process.env.NILECARE_SQLITE_PATH;
assert.ok(dbPath, "NILECARE_SQLITE_PATH must point to a disposable test database");

const payload = {
  full_name: "Synthetic Lead Response Test",
  email: "lead-response@example.test",
  phone: "+200000000000",
  whatsapp: null,
  country: "Testland",
  service_category: "consultation",
  preferred_contact_method: "email",
  message: "Synthetic response-minimization test only.",
  consent: true,
  source: "landing",
};

const response = await fetch(base + "/api/lead", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(payload),
});
assert.equal(response.status, 201);
const body = await response.json();
assert.equal(body.ok, true);
assert.equal(body.status, "LEAD_RECEIVED");
assert.equal(typeof body.lead_id, "string");
assert.ok(body.lead_id.length > 0);
assert.deepEqual(Object.keys(body).sort(), ["lead_id", "ok", "status"]);
for (const field of ["full_name", "email", "phone", "whatsapp", "message", "consent"]) {
  assert.equal(Object.hasOwn(body, field), false, "public success response must not expose " + field);
}

const db = new DatabaseSync(dbPath);
const row = db.prepare("SELECT payload FROM leads WHERE id = ?").get(body.lead_id);
assert.ok(row, "lead must be persisted even though its PII is not returned");
const stored = JSON.parse(row.payload);
assert.equal(stored.email, payload.email);
assert.equal(stored.full_name, payload.full_name);
db.close();

console.log("NILECARE_LEAD_RESPONSE_MINIMIZATION=PASS (201, opaque ID only, persisted row read back)");
