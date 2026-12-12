import { NextResponse } from "next/server";
import { runDryRun } from "../../../../lib/closer-dry-run";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 1024;

function response(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.NILECARE_CLOSER_DRY_RUN !== "true") {
    return response({ ok: false, status: "DRY_RUN_DISABLED_LOCAL_ONLY" }, 403);
  }
  const host = request.headers.get("host")?.toLowerCase() || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) {
    return response({ ok: false, status: "LOCALHOST_ONLY" }, 403);
  }
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return response({ ok: false, status: "CROSS_ORIGIN_REJECTED" }, 403);
      }
    } catch {
      return response({ ok: false, status: "INVALID_ORIGIN" }, 403);
    }
  }

  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => undefined);
          return response({ ok: false, status: "REQUEST_TOO_LARGE" }, 413);
        }
        chunks.push(value);
      }
    } catch {
      return response({ ok: false, status: "INVALID_REQUEST" }, 400);
    } finally {
      reader.releaseLock();
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return response({ ok: false, status: "INVALID_JSON" }, 400);
  }
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    (body as Record<string, unknown>).mode !== "dry_run" ||
    (body as Record<string, unknown>).synthetic !== true ||
    Object.keys(body as Record<string, unknown>).some((key) => !["mode", "synthetic"].includes(key))
  ) {
    return response({ ok: false, status: "SYNTHETIC_DRY_RUN_PAYLOAD_REQUIRED" }, 400);
  }
  const result = await runDryRun();
  return response(result, result.ok ? 201 : 503);
}
