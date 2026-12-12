import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { request as httpRequest } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = `${process.env.NILECARE_TEST_BASE_URL || "http://localhost:3012"}/api/patient-intake`;
const target = new URL(base);
const valid = {
  patient_name: "Synthetic Demo Person",
  email: "demo@example.test",
  phone: "",
  preferred_contact: "email",
  service: "dentistry",
  consent: true,
  demo_data: true,
};
const response = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(valid),
});
assert.equal(response.status, 201);
const result = await response.json();
assert.equal(result.status, "PATIENT_INTAKE_STORED");
assert.equal(result.readback, true);
assert.equal(result.outbound_enabled, false);

const noConsent = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ...valid, consent: false }),
});
assert.equal(noConsent.status, 400);

const sensitive = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ...valid, diagnosis: "must be rejected" }),
});
assert.equal(sensitive.status, 400);

const dbPath = process.env.NILECARE_PATIENT_INTAKE_DB_PATH || join(root, "Data", "nilecare-patient-intake-demo.sqlite");
const db = new DatabaseSync(dbPath);
const row = db.prepare("SELECT payload FROM patient_intakes WHERE id = ?").get(result.id);
assert.ok(row);
const payload = JSON.parse(row.payload);
assert.equal(payload.patient_name, valid.patient_name);
assert.equal(payload.consent, true);
assert.equal(payload.event_type, "patient_intake_received");
assert.equal(payload.status, "awaiting_human_review");
assert.equal(payload.synthetic, true);
assert.equal(payload.outbound_enabled, false);

const realData = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...valid, demo_data: false }) });
assert.equal(realData.status, 400);
const crossOrigin = await fetch(base, { method: "POST", headers: { "content-type": "application/json", origin: "https://attacker.invalid" }, body: JSON.stringify(valid) });
assert.equal(crossOrigin.status, 403);
const hostSpoof = await new Promise((resolve, reject) => {
  const req = httpRequest({
    hostname: target.hostname,
    port: Number(target.port || 80),
    path: target.pathname,
    method: "POST",
    headers: { host: "attacker.invalid", "content-type": "application/json" },
  }, (res) => {
    res.resume();
    res.on("end", () => resolve(res.statusCode));
  });
  req.on("error", reject);
  req.end(JSON.stringify(valid));
});
assert.equal(hostSpoof, 403);
const oversized = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...valid, padding: "x".repeat(9000) }) });
assert.equal(oversized.status, 413);
db.close();
console.log("NILECARE_PATIENT_INTAKE_INTEGRATION=PASS (201, consent/sensitive/real-data rejection, host/origin 403, oversized 413, SQLite readback)");
