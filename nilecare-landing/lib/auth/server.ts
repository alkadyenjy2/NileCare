import { createNeonAuth } from "@neon/auth/next/server";
import { isNeonAuthConfigured } from "./config.mjs";

export type NeonAuthInstance = ReturnType<typeof createNeonAuth>;

let authInstance: NeonAuthInstance | null = null;

export function getAuth(): NeonAuthInstance | null {
  if (!isNeonAuthConfigured()) return null;
  if (authInstance) return authInstance;

  authInstance = createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!.trim(),
    cookies: {
      secret: process.env.NEON_AUTH_COOKIE_SECRET!,
      sessionDataTtl: 60,
      sameSite: "lax",
    },
    logLevel: "error",
  });

  return authInstance;
}
