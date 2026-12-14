import { NextResponse } from "next/server";
import { neonHealthCheck } from "../../../lib/neon";
import { sqliteHealthCheck } from "../../../lib/sqlite";
import { supabaseHealthCheck } from "../../../lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = process.env.NILECARE_PERSISTENCE_PROVIDER?.toLowerCase() || "neon";
  if (provider === "sqlite") {
    const persistence = sqliteHealthCheck();
    return NextResponse.json(
      { status: persistence.ready ? "ok" : "degraded", service: "nilecare", persistence: { provider, ready: persistence.ready, database: persistence.database || null, schema: persistence.schema || null, status: persistence.status || null }, timestamp: new Date().toISOString() },
      { status: persistence.ready ? 200 : 503 },
    );
  }
  if (provider === "neon") {
    const persistence = await neonHealthCheck();
    return NextResponse.json(
      { status: persistence.ready ? "ok" : "degraded", service: "nilecare", persistence: { provider, ready: persistence.ready, database: persistence.database || null, schema: persistence.schema || null, status: persistence.status || null }, timestamp: new Date().toISOString() },
      { status: persistence.ready ? 200 : 503 },
    );
  }
  if (provider === "supabase") {
    const persistence = await supabaseHealthCheck();
    return NextResponse.json(
      { status: persistence.ready ? "ok" : "degraded", service: "nilecare", persistence: { provider, ready: persistence.ready, database: persistence.ready ? persistence.database : null, schema: persistence.ready ? persistence.schema : null, status: persistence.ready ? null : persistence.status }, timestamp: new Date().toISOString() },
      { status: persistence.ready ? 200 : 503 },
    );
  }
  return NextResponse.json(
    { status: "degraded", service: "nilecare", persistence: { provider, ready: false, database: null, schema: null, status: "UNKNOWN_PERSISTENCE_PROVIDER" }, timestamp: new Date().toISOString() },
    { status: 503 },
  );
}
