import { NextResponse } from "next/server";
import { verifyPaymobHmac } from "../../../../lib/paymob";
import { recordPaymentEvent } from "../../../../lib/supabase";

export async function POST(request: Request) {
  const url = new URL(request.url), body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ ok: false, status: "INVALID_PAYMOB_BODY" }, { status: 400 });
  }

  const event = body as Record<string, unknown>;
  const tx = event.obj && typeof event.obj === "object" && !Array.isArray(event.obj)
    ? event.obj as Record<string, unknown>
    : event;
  const hmac = request.headers.get("x-paymob-hmac") ?? url.searchParams.get("hmac") ?? String(event.hmac ?? "");
  if (!verifyPaymobHmac(tx, hmac)) {
    return NextResponse.json({ ok: false, status: "INVALID_PAYMOB_HMAC" }, { status: 401 });
  }

  const id = String(tx.id ?? event.id ?? "");
  if (!id) return NextResponse.json({ ok: false, status: "PAYMOB_EVENT_ID_MISSING" }, { status: 400 });
  if (typeof tx.success !== "boolean") {
    return NextResponse.json({ ok: false, status: "INVALID_PAYMOB_SUCCESS_FLAG" }, { status: 400 });
  }

  const result = await recordPaymentEvent({
    provider: "paymob",
    provider_event_id: id,
    status: tx.success ? "paid" : "failed",
    payload: event,
  }, request);
  if (!result.ok) return NextResponse.json(result, { status: result.status.startsWith("BLOCKED_") ? 503 : 502 });
  return NextResponse.json({ ok: true, duplicate: result.duplicate });
}
