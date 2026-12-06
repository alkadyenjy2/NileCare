import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(join(root, path), "utf8");
const [route, service, form, page] = await Promise.all([
  read("nilecare-landing/app/api/patient-intake/route.ts"),
  read("nilecare-landing/lib/patient-intake.ts"),
  read("nilecare-landing/app/PatientIntakeForm.tsx"),
  read("nilecare-landing/app/page.tsx"),
]);
assert.match(route, /NILECARE_PATIENT_INTAKE_ENABLED/);
assert.match(route, /NODE_ENV.*production/);
assert.match(route, /content-length|byteLength/);
assert.match(route, /origin/);
assert.match(route, /rateLimit|RATE_LIMIT/);
assert.match(route, /localhost|127\\.0\\.0\\.1/);
assert.match(route, /Cache-Control.*no-store|cache-control.*no-store/);
assert.match(route, /demo_data/);
assert.match(service, /DatabaseSync/);
assert.match(service, /patient_intakes/);
assert.match(service, /consent_confirmed/);
assert.match(service, /readback/);
assert.match(service, /synthetic:\s*true/);
assert.match(service, /outbound_enabled:\s*false/);
assert.match(service, /secure_delete=ON/);
assert.doesNotMatch(service, /DELETE\s+FROM\s+patient_intakes/i, "opening the local demo database must not delete records without an approved retention policy");
assert.match(service, /isolated NileCare Data directory/);
assert.doesNotMatch(service, /fetch\s*\(|telnyx|sendWhatsApp/i);
assert.match(form, /consent/);
assert.match(form, /demo_data/);
assert.match(form, /fictional test data/);
assert.match(form, /service/);
assert.doesNotMatch(form, /diagnosis|medical history|symptom/i);
assert.match(page, /PatientIntakeForm/);
console.log("NILECARE_PATIENT_INTAKE_TEST=PASS");
