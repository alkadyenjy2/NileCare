const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TENANT_TABLES = new Set(["leads", "lead_events", "clinic_offers", "payment_events", "whatsapp_messages"]);

function trimTrailingSlashes(value) {
  let result = value;
  while (result.endsWith("/")) result = result.slice(0, -1);
  return result;
}

function isHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function isNeonServicePairConfigured(dataApiUrl, authBaseUrl) {
  if (!isHttpsUrl(dataApiUrl) || !isHttpsUrl(authBaseUrl)) return false;
  try {
    const api = new URL(dataApiUrl);
    const auth = new URL(authBaseUrl);
    const expectedAuthHost = api.hostname.replace(".apirest.", ".neonauth.");
    const apiPath = trimTrailingSlashes(api.pathname);
    const authPath = trimTrailingSlashes(auth.pathname);
    const apiSuffix = "/rest/v1";
    const authSuffix = "/auth";
    if (!apiPath.endsWith(apiSuffix) || !authPath.endsWith(authSuffix)) return false;
    return expectedAuthHost !== api.hostname
      && expectedAuthHost === auth.hostname
      && apiPath.slice(0, -apiSuffix.length) === authPath.slice(0, -authSuffix.length);
  } catch {
    return false;
  }
}

export function activeOrganizationIdFromJwt(jwt) {
  if (typeof jwt !== "string") return null;
  const parts = jwt.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const organizationId = payload?.o?.id;
    return typeof organizationId === "string" && UUID_PATTERN.test(organizationId) ? organizationId : null;
  } catch {
    return null;
  }
}

/**
 * Resolve a request's own HttpOnly session cookie directly against Managed
 * Better Auth. Do not use the Neon SDK's shared server-side session cache here:
 * it is module-global and can reuse another request's session in Node workers.
 * Neon Data API validates the returned JWT signature; RLS independently checks
 * active organization and current membership.
 */
export async function getRequestTenantContext(request, env = process.env, fetchImpl = fetch) {
  const authBaseUrl = typeof env.NEON_AUTH_BASE_URL === "string" ? env.NEON_AUTH_BASE_URL.trim() : "";
  const cookie = request?.headers?.get?.("cookie");
  if (!isHttpsUrl(authBaseUrl) || typeof cookie !== "string" || !cookie.trim()) return null;
  try {
    const authUrl = `${trimTrailingSlashes(authBaseUrl)}/get-session`;
    const response = await fetchImpl(authUrl, {
      method: "GET",
      headers: { cookie, Origin: new URL(request.url).origin },
      cache: "no-store",
      redirect: "manual",
    });
    if (!response.ok) return null;
    const jwt = response.headers.get("set-auth-jwt");
    const tenantId = activeOrganizationIdFromJwt(jwt);
    return jwt && tenantId ? { jwt, tenantId } : null;
  } catch {
    return null;
  }
}

export async function neonDataApiProbe(request, env = process.env, fetchImpl = fetch) {
  const dataApiUrl = typeof env.NEON_DATA_API_URL === "string" ? env.NEON_DATA_API_URL.trim() : "";
  const authBaseUrl = typeof env.NEON_AUTH_BASE_URL === "string" ? env.NEON_AUTH_BASE_URL.trim() : "";
  if (!isNeonServicePairConfigured(dataApiUrl, authBaseUrl)) return { ready: false, status: "BLOCKED_DATA_API_NOT_CONFIGURED" };
  if (typeof env.NEON_AUTH_COOKIE_SECRET !== "string" || env.NEON_AUTH_COOKIE_SECRET.length < 32) {
    return { ready: false, status: "BLOCKED_NEON_AUTH_NOT_CONFIGURED" };
  }
  const context = await getRequestTenantContext(request, env, fetchImpl);
  if (!context) return { ready: false, status: "BLOCKED_TENANT_CONTEXT_REQUIRED" };
  try {
    const response = await fetchImpl(`${trimTrailingSlashes(dataApiUrl)}/leads?select=id&limit=1`, {
      method: "GET",
      headers: { Authorization: `Bearer ${context.jwt}` },
      cache: "no-store",
    });
    if (!response.ok) return { ready: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: response.status };
    await response.json().catch(() => null);
    return { ready: true, database: "neon_data_api", schema: "public" };
  } catch {
    return { ready: false, status: "PERSISTENCE_PROVIDER_ERROR" };
  }
}

export async function neonDataApiLeadExists({ dataApiUrl, jwt, tenantId, leadId, fetchImpl = fetch }) {
  if (!isHttpsUrl(dataApiUrl) || !trimTrailingSlashes(new URL(dataApiUrl).pathname).endsWith("/rest/v1")) {
    return { ok: false, status: "BLOCKED_DATA_API_NOT_CONFIGURED" };
  }
  if (typeof jwt !== "string" || activeOrganizationIdFromJwt(jwt) !== tenantId) {
    return { ok: false, status: "BLOCKED_TENANT_AUTH_REQUIRED" };
  }
  if (typeof leadId !== "string" || !UUID_PATTERN.test(leadId)) return { ok: false, status: "INVALID_LEAD_REFERENCE" };
  try {
    const url = new URL(`${trimTrailingSlashes(dataApiUrl)}/leads`);
    url.searchParams.set("select", "id");
    url.searchParams.set("id", `eq.${leadId}`);
    url.searchParams.set("limit", "1");
    const response = await fetchImpl(url, { method: "GET", headers: { Authorization: `Bearer ${jwt}` }, cache: "no-store" });
    if (!response.ok) return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: response.status };
    const rows = await response.json().catch(() => null);
    return { ok: true, exists: Array.isArray(rows) && rows.length === 1 };
  } catch {
    return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR" };
  }
}

export async function neonDataApiInsert({ dataApiUrl, jwt, tenantId, table, data, fetchImpl = fetch }) {
  if (!isHttpsUrl(dataApiUrl) || !trimTrailingSlashes(new URL(dataApiUrl).pathname).endsWith("/rest/v1")) {
    return { ok: false, status: "BLOCKED_DATA_API_NOT_CONFIGURED" };
  }
  if (typeof jwt !== "string" || jwt.split(".").length !== 3 || !UUID_PATTERN.test(String(tenantId ?? ""))
    || activeOrganizationIdFromJwt(jwt) !== tenantId) {
    return { ok: false, status: "BLOCKED_TENANT_AUTH_REQUIRED" };
  }
  if (!TENANT_TABLES.has(table)) return { ok: false, status: "BLOCKED_TABLE_NOT_ALLOWED" };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, status: "INVALID_PERSISTENCE_PAYLOAD" };
  if (Object.prototype.hasOwnProperty.call(data, "tenant_id")) return { ok: false, status: "UNTRUSTED_TENANT_ID" };

  try {
    const response = await fetchImpl(`${trimTrailingSlashes(dataApiUrl)}/${table}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ ...data, tenant_id: tenantId }),
      cache: "no-store",
    });
    if (response.status === 409) return { ok: true, duplicate: true };
    if (!response.ok) return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: response.status };
    const rows = await response.json().catch(() => null);
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row && typeof row === "object"
      ? { ok: true, duplicate: false, data: row }
      : { ok: false, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: response.status };
  } catch {
    return { ok: false, status: "PERSISTENCE_PROVIDER_ERROR" };
  }
}
