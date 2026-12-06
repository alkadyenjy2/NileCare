import { NextResponse } from "next/server";
import { createPatientIntake, type PatientIntake } from "../../../lib/patient-intake";

export const runtime = "nodejs";

const SERVICES = ["dentistry", "dermatology", "physiotherapy", "other"] as const;
const CONTACTS = ["email", "phone"] as const;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 20;
const MAX_BODY_BYTES = 8 * 1024;
let rateWindowStarted = Date.now();
let rateWindowCount = 0;

function response(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

async function readBodyLimited(request: Request): Promise<{ text: string; tooLarge: boolean; invalidEncoding: boolean }> {
  const reader = request.body?.getReader();
  if (!reader) return { text: "", tooLarge: false, invalidEncoding: false };
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { text: "", tooLarge: true, invalidEncoding: false };
      }
      chunks.push(value);
    }
  } catch {
    return { text: "", tooLarge: false, invalidEncoding: true };
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), tooLarge: false, invalidEncoding: false };
  } catch {
    return { text: "", tooLarge: false, invalidEncoding: true };
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.NILECARE_PATIENT_INTAKE_ENABLED !== "true") {
    return response({ ok: false, status: "PATIENT_INTAKE_DISABLED_LOCAL_DEMO_ONLY" }, 403);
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

  const now = Date.now();
  if (now - rateWindowStarted >= WINDOW_MS) {
    rateWindowStarted = now;
    rateWindowCount = 0;
  }
  if (rateWindowCount >= MAX_REQUESTS) {
    return response({ ok: false, status: "RATE_LIMITED" }, 429);
  }
  rateWindowCount += 1;

  const parsedBody = await readBodyLimited(request);
  if (parsedBody.tooLarge) return response({ ok: false, status: "REQUEST_TOO_LARGE" }, 413);
  if (parsedBody.invalidEncoding) return response({ ok: false, status: "INVALID_JSON" }, 400);
  let body: unknown;
  try { body = JSON.parse(parsedBody.text); } catch { return response({ ok: false, status: "INVALID_JSON" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response({ ok: false, status: "INVALID_INTAKE" }, 400);
  }
  const x = body as Record<string, unknown>;
  const allowed = ["patient_name", "email", "phone", "preferred_contact", "service", "consent", "demo_data"];
  if (Object.keys(x).some((key) => !allowed.includes(key))) {
    return response({ ok: false, status: "UNSUPPORTED_OR_SENSITIVE_FIELD" }, 400);
  }
  if (x.demo_data !== true) return response({ ok: false, status: "DEMO_DATA_ONLY" }, 400);

  const name = typeof x.patient_name === "string" ? x.patient_name.trim() : "";
  const email = typeof x.email === "string" ? x.email.trim() : "";
  const phone = typeof x.phone === "string" ? x.phone.trim() : "";
  if (name.length < 2 || name.length > 100 || email.length > 254 || phone.length > 40 ||
      (!email && !phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      (phone && !/^[+0-9()\s.-]{7,40}$/.test(phone)) ||
      !CONTACTS.includes(x.preferred_contact as typeof CONTACTS[number]) ||
      !SERVICES.includes(x.service as typeof SERVICES[number]) ||
      x.consent !== true ||
      (x.preferred_contact === "email" && !email) ||
      (x.preferred_contact === "phone" && !phone)) {
    return response({ ok: false, status: "INTAKE_VALIDATION_FAILED" }, 400);
  }

  const input: PatientIntake = {
    patient_name: name,
    email: email || null,
    phone: phone || null,
    preferred_contact: x.preferred_contact as PatientIntake["preferred_contact"],
    service: x.service as PatientIntake["service"],
    consent: true,
  };
  try {
    const result = createPatientIntake(input);
    return response(result, result.ok ? 201 : 503);
  } catch {
    return response({ ok: false, status: "INTAKE_STORAGE_UNAVAILABLE" }, 503);
  }
}
