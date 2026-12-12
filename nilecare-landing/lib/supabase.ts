import { isSqliteConfigured, sqliteInsert } from "./sqlite";
import { probeSupabaseHealth } from "./supabase-health";
import type { LeadInput } from "./domain";
import { getRequestTenantContext, isNeonServicePairConfigured, neonDataApiInsert } from "./auth/data-api.mjs";

type Offer = { clinic_name: string; service: string; price: number; currency: string; included: string[]; excluded: string[]; delivery_time: string; refund_policy: string; approved: boolean };
type EventResult = { ok: true; duplicate: boolean; data?: unknown } | { ok: false; status: string; provider_status?: number; detail?: string };
const base = () => { const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY; return url && key ? { url: url.replace(/\/$/, ""), key } : null; };
function provider() { return process.env.NILECARE_PERSISTENCE_PROVIDER?.toLowerCase() || "neon"; }

async function insert(table: "leads" | "clinic_offers" | "payment_events" | "lead_events" | "whatsapp_messages", data: Record<string, unknown>, request?: Request): Promise<EventResult> {
  if (provider() === "sqlite") return sqliteInsert(table, data);
  if (provider() === "supabase") return { ok: false, status: "BLOCKED_TENANT_DATA_API_REQUIRED" };
  if (provider() !== "neon") return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", detail: "Unknown persistence provider" };

  const dataApiUrl = process.env.NEON_DATA_API_URL?.trim() || "";
  if (!dataApiUrl) return { ok: false, status: "BLOCKED_DATA_API_NOT_CONFIGURED" };
  const context = request ? await getRequestTenantContext(request) : null;
  if (!context) return { ok: false, status: "BLOCKED_TENANT_CONTEXT_REQUIRED" };

  return neonDataApiInsert({
    dataApiUrl,
    jwt: context.jwt,
    tenantId: context.tenantId,
    table,
    data,
  });
}

export function isSupabaseConfigured() { return Boolean(base()); }
export async function supabaseHealthCheck() {
  const b = base();
  return probeSupabaseHealth({ url: b?.url, key: b?.key });
}
export function isPersistenceConfigured() {
  if (provider() === "sqlite") return isSqliteConfigured();
  if (provider() === "neon") {
    const url = process.env.NEON_DATA_API_URL?.trim() || "";
    const authUrl = process.env.NEON_AUTH_BASE_URL?.trim() || "";
    try {
      return isNeonServicePairConfigured(url, authUrl) && (process.env.NEON_AUTH_COOKIE_SECRET?.length || 0) >= 32;
    } catch {
      return false;
    }
  }
  return false;
}
export async function persistLead(lead: LeadInput, request?: Request) { return insert("leads", lead as unknown as Record<string, unknown>, request); }
export async function persistOffer(offer: Offer, request?: Request) { return insert("clinic_offers", offer as unknown as Record<string, unknown>, request); }
export async function recordPaymentEvent(event: { provider: string; provider_event_id: string; status: string; payload: unknown }, request?: Request) { return insert("payment_events", event, request); }
export async function recordLeadEvent(event: { event_type: string; external_id: string; payload: unknown }, request?: Request) { return insert("lead_events", event, request); }
export async function recordWhatsAppMessage(event: { provider_message_id: string; direction: "inbound" | "outbound"; phone?: string | null; payload: unknown }, request?: Request) { return insert("whatsapp_messages", event, request); }
