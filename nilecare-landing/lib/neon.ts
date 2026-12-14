type NeonResult = { fields: { name: string }[]; rows: string[][] };

const base = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  let parsed: URL;
  try { parsed = new URL(connectionString); } catch { return null; }
  if (!parsed.hostname || !parsed.username || !parsed.pathname) return null;
  const port = parsed.port ? Number(parsed.port) : 443;
  return { connectionString, endpoint: `https://${parsed.hostname}:${port}/sql` };
};

/**
 * Owner-backed SQL is restricted to the read-only infrastructure health probe.
 * Tenant-owned application writes must use the authenticated Neon Data API path.
 */
async function healthQuery(sql: string): Promise<NeonResult> {
  if (!/^\s*select\b/i.test(sql)) throw Object.assign(new Error("Read-only health query required"), { code: "READ_ONLY" });
  const b = base();
  if (!b) throw Object.assign(new Error("DATABASE_URL is not configured"), { code: "CONFIG" });
  const response = await fetch(b.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": b.connectionString,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "true",
    },
    body: JSON.stringify({ query: sql, params: [] }),
    cache: "no-store",
  });
  if (response.ok) return await response.json() as NeonResult;
  throw Object.assign(new Error(`Neon HTTP ${response.status}`), { status: response.status });
}

export function isNeonConfigured() { return Boolean(base()); }

export async function neonHealthCheck() {
  try {
    const result = await healthQuery("select current_database() as database,current_schema() as schema");
    const row = result.rows?.[0] || [];
    const fields = result.fields || [];
    const values = Object.fromEntries(row.map((value, index) => [fields[index]?.name || String(index), value]));
    return { ready: true as const, database: values.database || null, schema: values.schema || null };
  } catch (error: any) {
    if (error?.code === "CONFIG") return { ready: false as const, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" };
    return { ready: false as const, status: "PERSISTENCE_PROVIDER_ERROR", provider_status: error?.status };
  }
}
