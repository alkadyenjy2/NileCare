export type SupabaseHealthResult =
  | { ready: true; database: "supabase"; schema: "public" }
  | { ready: false; status: string; provider_status?: number };

export async function probeSupabaseHealth(input: {
  url?: string;
  key?: string;
  fetchImpl?: typeof fetch;
}): Promise<SupabaseHealthResult> {
  if (!input.url || !input.key) {
    return { ready: false, status: "BLOCKED_PERSISTENCE_NOT_CONFIGURED" };
  }

  const fetchImpl = input.fetchImpl ?? fetch;
  const baseUrl = input.url.endsWith("/") ? input.url.slice(0, -1) : input.url;

  try {
    const response = await fetchImpl(baseUrl + "/rest/v1/", {
      method: "GET",
      headers: {
        apikey: input.key,
        Authorization: "Bearer " + input.key,
        Accept: "application/openapi+json",
      },
      cache: "no-store",
    });
    if (!response.ok) {
      return {
        ready: false,
        status: "PERSISTENCE_PROVIDER_ERROR",
        provider_status: response.status,
      };
    }
    return { ready: true, database: "supabase", schema: "public" };
  } catch {
    return { ready: false, status: "PERSISTENCE_PROVIDER_UNAVAILABLE" };
  }
}
