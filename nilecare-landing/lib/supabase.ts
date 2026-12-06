import { neonInsert } from "./neon";
import { isSqliteConfigured, sqliteInsert } from "./sqlite";
import { probeSupabaseHealth } from "./supabase-health";
import type { LeadInput } from "./domain";

type Offer = { clinic_name: string; service: string; price: number; currency: string; included: string[]; excluded: string[]; delivery_time: string; refund_policy: string; approved: boolean };
type EventResult = { ok: true; duplicate: boolean; data?: unknown } | { ok: false; status: string; provider_status?: number; detail?: string };
const base = () => { const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY; return url && key ? { url: url.replace(/\/$/, ""), key } : null; };
async function supabaseInsert(table: string, data: unknown): Promise<EventResult> {
  const b = base(); if (!b) return { ok: false, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" };
  const r = await fetch(b.url + "/rest/v1/" + table, { method: "POST", headers: { apikey: b.key, Authorization: "Bearer " + b.key, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(data), cache: "no-store" });
  if (r.status === 409) return { ok: true, duplicate: true };
  if (!r.ok) return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: r.status, detail: (await r.text().catch(() => "")).slice(0, 500) };
  return { ok: true, duplicate: false, data: await r.json().catch(() => null) };
}
function provider() { return process.env.NILECARE_PERSISTENCE_PROVIDER?.toLowerCase() || "neon"; }
async function insert(table: string, data: Record<string, unknown>): Promise<EventResult> {
  if (provider() === "sqlite") return sqliteInsert(table, data);
  if (provider() === "supabase") return supabaseInsert(table, data);
  if (provider() === "neon") return neonInsert(table, data);
  return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", detail: "Unknown persistence provider" };
}
export function isSupabaseConfigured() { return Boolean(base()); }
export async function supabaseHealthCheck() {
  const b = base();
  return probeSupabaseHealth({ url: b?.url, key: b?.key });
}
export function isPersistenceConfigured() { return provider() === "sqlite" ? isSqliteConfigured() : provider() === "neon" ? Boolean(process.env.DATABASE_URL) : provider() === "supabase" ? Boolean(base()) : false; }
export async function persistLead(lead: LeadInput) { return insert("leads", lead as unknown as Record<string, unknown>); }
export async function persistOffer(offer: Offer) { return insert("clinic_offers", offer as unknown as Record<string, unknown>); }
export async function recordPaymentEvent(event: { provider: string; provider_event_id: string; status: string; payload: unknown }) { return insert("payment_events", event); }
export async function recordLeadEvent(event: { event_type: string; external_id: string; payload: unknown }) { return insert("lead_events", event); }
export async function recordWhatsAppMessage(event: { provider_message_id: string; direction: "inbound" | "outbound"; phone?: string | null; payload: unknown }) { return insert("whatsapp_messages", event); }
