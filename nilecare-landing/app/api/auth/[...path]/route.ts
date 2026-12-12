import { NextResponse } from "next/server";
import { getAuth } from "../../../../lib/auth/server";

const unavailable = async () =>
  NextResponse.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });

const handlers = getAuth()?.handler();

export const GET = handlers?.GET ?? unavailable;
export const POST = handlers?.POST ?? unavailable;
export const PUT = handlers?.PUT ?? unavailable;
export const PATCH = handlers?.PATCH ?? unavailable;
export const DELETE = handlers?.DELETE ?? unavailable;
