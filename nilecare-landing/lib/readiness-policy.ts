export type ProductionPersistencePolicyInput = {
  provider: string;
  nodeEnv: string | undefined;
  configured: boolean;
};

export type PersistenceProbeResult = {
  ready: boolean;
  status?: string | null;
  database?: string | null;
  schema?: string | null;
};

export type PersistenceProbes = {
  neon: () => Promise<PersistenceProbeResult>;
  supabase: () => Promise<PersistenceProbeResult>;
  sqlite: () => PersistenceProbeResult | Promise<PersistenceProbeResult>;
};

export function isProductionPersistenceReady(input: ProductionPersistencePolicyInput): boolean {
  return input.nodeEnv === "production" && input.provider !== "sqlite" && input.configured;
}

export async function resolveProductionPersistence(input: {
  provider: string;
  nodeEnv: string | undefined;
  probes: PersistenceProbes;
}) {
  let probe: PersistenceProbeResult;
  if (input.provider === "neon") {
    probe = await input.probes.neon();
  } else if (input.provider === "supabase") {
    probe = await input.probes.supabase();
  } else if (input.provider === "sqlite") {
    probe = await input.probes.sqlite();
  } else {
    probe = { ready: false, status: "UNKNOWN_PERSISTENCE_PROVIDER" };
  }

  const ready = isProductionPersistenceReady({
    provider: input.provider,
    nodeEnv: input.nodeEnv,
    configured: probe.ready,
  });
  const status = ready
    ? null
    : probe.status
      ?? (input.provider === "sqlite"
        ? "LOCAL_ONLY_PROVIDER"
        : input.nodeEnv !== "production"
          ? "PRODUCTION_ENVIRONMENT_REQUIRED"
          : "PERSISTENCE_PROVIDER_UNAVAILABLE");
  const missing = ready ? [] : [
    ...(input.provider === "sqlite" ? ["SQLite is local-only and cannot satisfy production readiness"] : []),
    ...(input.nodeEnv !== "production" ? ["NODE_ENV=production"] : []),
    ...(!probe.ready ? [probe.status ?? "PERSISTENCE_PROVIDER_UNAVAILABLE"] : []),
  ];

  return {
    ready,
    provider: input.provider,
    database: ready ? probe.database ?? null : null,
    schema: ready ? probe.schema ?? null : null,
    status,
    missing,
  };
}
