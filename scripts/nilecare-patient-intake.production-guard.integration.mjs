import assert from "node:assert/strict";

const patient = await fetch("http://localhost:3014/api/patient-intake", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
assert.equal(patient.status, 403);
const patientBody = await patient.json();
assert.equal(patientBody.status, "PATIENT_INTAKE_DISABLED_LOCAL_DEMO_ONLY");

const closer = await fetch("http://localhost:3014/api/closer/dry-run", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "dry_run", synthetic: true }),
});
assert.equal(closer.status, 403);
const closerBody = await closer.json();
assert.equal(closerBody.status, "DRY_RUN_DISABLED_LOCAL_ONLY");

const readiness = await fetch("http://localhost:3014/api/readiness", {
  headers: { "x-nilecare-internal-secret": "nilecare-test-secret" },
});
assert.equal(readiness.status, 200);
const readinessBody = await readiness.json();
assert.equal(readinessBody.persistence.provider, "sqlite");
assert.equal(readinessBody.persistence.ready, false);
assert.equal(readinessBody.mvp_launch_ready, false);

console.log("NILECARE_PRODUCTION_LOCAL-DEMO_GUARDS=PASS (Patient Intake 403, Closer 403, SQLite readiness false)");
