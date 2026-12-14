import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { request as httpRequest } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = `${process.env.NILECARE_TEST_BASE_URL || "http://localhost:3012"}/api/closer/dry-run`;
const target = new URL(base);
const response = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "dry_run", synthetic: true }),
});
assert.equal(response.status, 201);
const result = await response.json();
assert.equal(result.status, "DRY_RUN_VERIFIED");
assert.equal(result.outbound_enabled, false);
assert.equal(result.event_count, 4);
assert.equal(result.readback, true);

const rejected = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "dry_run", synthetic: true, phone: "+15555550100" }),
});
assert.equal(rejected.status, 400);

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
  req.end(JSON.stringify({ mode: "dry_run", synthetic: true }));
});
assert.equal(hostSpoof, 403);

const crossOrigin = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json", origin: "https://attacker.invalid" },
  body: JSON.stringify({ mode: "dry_run", synthetic: true }),
});
assert.equal(crossOrigin.status, 403);

const oversized = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "dry_run", synthetic: true, padding: "x".repeat(2048) }),
});
assert.equal(oversized.status, 413);

const dbPath = process.env.NILECARE_SQLITE_PATH || join(root, "Data", "nilecare-closer-dryrun-test.sqlite");
const db = new DatabaseSync(dbPath);
const rows = db.prepare("SELECT payload FROM lead_events WHERE external_key LIKE ? ORDER BY created_at").all(result.run_id + ":%");
assert.equal(rows.length, 4);
const events = rows.map((row) => JSON.parse(row.payload));
assert.deepEqual(events.map((event) => event.event_type), [
  "dry_run_started", "consent_confirmed", "whatsapp_requested", "human_handoff"
]);
assert.ok(events.every((event) => event.payload.synthetic === true));
assert.ok(events.every((event) => event.payload.outbound_enabled === false));
db.close();
console.log("NILECARE_CLOSER_DRY_RUN_INTEGRATION=PASS (201, unsafe payload 400, host/origin 403, oversized 413, SQLite 4/4 readback)");
