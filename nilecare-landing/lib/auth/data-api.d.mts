export interface NileCareTenantContext {
  jwt: string;
  tenantId: string;
}

export function isNeonServicePairConfigured(dataApiUrl: string, authBaseUrl: string): boolean;
export function activeOrganizationIdFromJwt(jwt: string | null | undefined): string | null;
export function getRequestTenantContext(
  request: Request,
  env?: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): Promise<NileCareTenantContext | null>;
export function neonDataApiProbe(
  request: Request,
  env?: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): Promise<{ ready: boolean; status?: string; provider_status?: number; database?: string; schema?: string }>;
export function neonDataApiLeadExists(args: {
  dataApiUrl: string; jwt: string; tenantId: string; leadId: string; fetchImpl?: typeof fetch;
}): Promise<{ ok: true; exists: boolean } | { ok: false; status: string; provider_status?: number }>;
export function neonDataApiInsert(args: {
  dataApiUrl: string;
  jwt: string;
  tenantId: string;
  table: "leads" | "lead_events" | "clinic_offers" | "payment_events" | "whatsapp_messages";
  data: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}): Promise<
  | { ok: true; duplicate: boolean; data?: Record<string, unknown> }
  | { ok: false; status: string; provider_status?: number }
>;
