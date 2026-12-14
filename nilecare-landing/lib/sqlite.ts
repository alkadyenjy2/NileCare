import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

type Result = { ok: true; duplicate: boolean; data?: unknown } | { ok: false; status: string; detail?: string };
type Row = Record<string, unknown>;
const allowed = new Set(["leads", "clinic_offers", "payment_events", "lead_events", "whatsapp_messages"]);
const path = () => resolve(process.env.NILECARE_SQLITE_PATH || resolve(process.cwd(), "..", "Data", "nilecare.sqlite"));
let db: DatabaseSync | undefined;
function database() {
  if (db) return db;
  const filename = path();
  mkdirSync(dirname(filename), { recursive: true });
  db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  db.exec(`CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS clinic_offers (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payment_events (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, external_key TEXT UNIQUE, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS lead_events (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, external_key TEXT UNIQUE, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS whatsapp_messages (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, external_key TEXT UNIQUE, payload TEXT NOT NULL);`);
  return db;
}
function externalKey(table: string, data: Row): string | null {
  if (table === "payment_events" && data.provider_event_id) return String(data.provider_event_id);
  if (table === "lead_events" && data.external_id) return String(data.external_id);
  if (table === "whatsapp_messages" && data.provider_message_id) return String(data.provider_message_id);
  return null;
}
export function isSqliteConfigured() {
  return process.env.NILECARE_PERSISTENCE_PROVIDER?.toLowerCase() === "sqlite" && process.env.NODE_ENV !== "production";
}
export function sqliteDatabasePath() { return path(); }
export async function sqliteInsert(table: string, data: Row): Promise<Result> {
  if (!isSqliteConfigured()) return { ok: false, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" };
  if (!allowed.has(table)) return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", detail: "Unsupported persistence table" };
  try {
    const conn = database();
    const id = randomUUID();
    const created_at = new Date().toISOString();
    const external_key = externalKey(table, data);
    const payload = JSON.stringify(data);
    if (["payment_events", "lead_events", "whatsapp_messages"].includes(table)) {
      const stmt = conn.prepare(`INSERT INTO "${table}" (id, created_at, external_key, payload) VALUES (?, ?, ?, ?)`);
      stmt.run(id, created_at, external_key, payload);
    } else {
      const stmt = conn.prepare(`INSERT INTO "${table}" (id, created_at, payload) VALUES (?, ?, ?)`);
      stmt.run(id, created_at, payload);
    }
    return { ok: true, duplicate: false, data: { id, created_at, ...data } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE constraint failed")) return { ok: true, duplicate: true };
    return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", detail: message.slice(0, 500) };
  }
}
export function sqliteReadLeadById(id: string) {
  const row = database().prepare("SELECT id, created_at, payload FROM leads WHERE id = ?").get(id) as {id:string;created_at:string;payload:string}|undefined;
  return row ? { id: row.id, created_at: row.created_at, ...JSON.parse(row.payload) } : null;
}

export function sqliteReadLeadEvents(runId: string) {
  const rows = database().prepare("SELECT id, created_at, external_key, payload FROM lead_events WHERE external_key LIKE ? ORDER BY created_at ASC").all(runId + ":%") as Array<{id:string;created_at:string;external_key:string;payload:string}>;
  return rows.map((row) => ({ id: row.id, created_at: row.created_at, external_id: row.external_key, ...JSON.parse(row.payload) }));
}

export function sqliteHealthCheck() {
  if (!isSqliteConfigured()) return { ready: false as const, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" };
  try {
    const result = database().prepare("PRAGMA integrity_check").get() as { integrity_check?: string } | undefined;
    const ready = result?.integrity_check === "ok";
    return { ready, database: "local", schema: "sqlite", status: ready ? undefined : "SQLITE_INTEGRITY_CHECK_FAILED" };
  } catch {
    return { ready: false as const, status: "PERSISTENCE_PROVIDER_ERROR" };
  }
}
