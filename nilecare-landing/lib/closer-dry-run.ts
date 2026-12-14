import { randomUUID } from "node:crypto";
import { isSqliteConfigured, sqliteReadLeadEvents } from "./sqlite";
import { recordLeadEvent } from "./supabase";

const SCENARIO = [
  { event_type: "dry_run_started", note: "Synthetic lead entered the closer simulation" },
  { event_type: "consent_confirmed", note: "Synthetic consent branch exercised; no real person contacted" },
  { event_type: "whatsapp_requested", note: "WhatsApp action recorded as a request only; no message sent" },
  { event_type: "human_handoff", note: "Medical, pricing, or policy questions routed to a human" },
] as const;

export async function runDryRun() {
  if (!isSqliteConfigured() || process.env.NILECARE_PERSISTENCE_PROVIDER?.toLowerCase() !== "sqlite") {
    return { ok: false as const, status: "BLOCKED_LOCAL_SQLITE_REQUIRED" };
  }
  const runId = randomUUID();
  for (const item of SCENARIO) {
    const stored = await recordLeadEvent({
      event_type: item.event_type,
      external_id: runId + ":" + item.event_type,
      payload: {
        run_id: runId,
        synthetic: true,
        persona: "sara",
        service: "dentistry",
        package: "Comfort",
        outbound_enabled: false,
        note: item.note,
      },
    });
    if (!stored.ok) return { ok: false as const, status: stored.status, detail: stored.detail };
  }
  const readback = sqliteReadLeadEvents(runId);
  if (readback.length !== SCENARIO.length) {
    return { ok: false as const, status: "DRY_RUN_READBACK_MISMATCH", expected: SCENARIO.length, actual: readback.length };
  }
  return {
    ok: true as const,
    status: "DRY_RUN_VERIFIED",
    run_id: runId,
    outbound_enabled: false as const,
    event_count: readback.length,
    events: readback.map((event) => ({ event_type: event.event_type, created_at: event.created_at })),
    readback: true as const,
  };
}
