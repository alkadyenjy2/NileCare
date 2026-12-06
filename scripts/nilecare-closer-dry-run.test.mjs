import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(join(root, path), "utf8");
const [route, service, sqlite] = await Promise.all([
  read("nilecare-landing/app/api/closer/dry-run/route.ts"),
  read("nilecare-landing/lib/closer-dry-run.ts"),
  read("nilecare-landing/lib/sqlite.ts"),
]);
assert.match(route, /NILECARE_CLOSER_DRY_RUN/);
assert.match(route, /synthetic/);
assert.match(route, /runDryRun/);
assert.match(service, /dry_run_started/);
assert.match(service, /consent_confirmed/);
assert.match(service, /whatsapp_requested/);
assert.match(service, /human_handoff/);
assert.match(service, /outbound_enabled:\s*false/);
assert.match(service, /sqliteReadLeadEvents/);
assert.match(sqlite, /sqliteReadLeadEvents/);
assert.match(service, /readback/);
assert.doesNotMatch(service, /fetch\s*\(|telnyx|sendWhatsApp/i);
console.log("NILECARE_CLOSER_DRY_RUN_TEST=PASS");
