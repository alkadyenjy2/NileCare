import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type PatientIntake = {
  patient_name: string;
  email: string | null;
  phone: string | null;
  preferred_contact: "email" | "phone";
  service: "dentistry" | "dermatology" | "physiotherapy" | "other";
  consent: true;
};

function database() {
  const dataDirectory = resolve(process.cwd(), "..", "Data");
  const configured = resolve(process.env.NILECARE_PATIENT_INTAKE_DB_PATH || resolve(dataDirectory, "nilecare-patient-intake-demo.sqlite"));
  if (configured !== dataDirectory && !configured.startsWith(dataDirectory + sep)) {
    throw new Error("Patient intake database must remain inside the isolated NileCare Data directory");
  }
  mkdirSync(dirname(configured), { recursive: true });
  const db = new DatabaseSync(configured);
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS patient_intakes (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL); PRAGMA wal_checkpoint(TRUNCATE);");
  return db;
}

export function createPatientIntake(input: PatientIntake) {
  const db = database();
  try {
    const id = randomUUID();
    const created_at = new Date().toISOString();
    const payload = {
      event_type: "patient_intake_received",
      consent_event: "consent_confirmed",
      ...input,
      consent_recorded_at: created_at,
      synthetic: true,
      outbound_enabled: false,
      status: "awaiting_human_review",
    };
    db.prepare("INSERT INTO patient_intakes (id, created_at, payload) VALUES (?, ?, ?)").run(id, created_at, JSON.stringify(payload));
    const row = db.prepare("SELECT id, created_at, payload FROM patient_intakes WHERE id = ?").get(id) as { id: string; created_at: string; payload: string } | undefined;
    if (!row) return { ok: false as const, status: "PATIENT_INTAKE_READBACK_FAILED" };
    const readback = JSON.parse(row.payload) as typeof payload;
    if (readback.event_type !== "patient_intake_received" || readback.consent !== true || readback.synthetic !== true || readback.outbound_enabled !== false) {
      return { ok: false as const, status: "PATIENT_INTAKE_READBACK_MISMATCH" };
    }
    return { ok: true as const, status: "PATIENT_INTAKE_STORED", id: row.id, created_at: row.created_at, readback: true as const, outbound_enabled: false as const };
  } finally {
    db.close();
  }
}
