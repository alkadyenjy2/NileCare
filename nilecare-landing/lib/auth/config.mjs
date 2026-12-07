export function isNeonAuthConfigured(env = process.env) {
  const baseUrl = typeof env.NEON_AUTH_BASE_URL === "string" ? env.NEON_AUTH_BASE_URL.trim() : "";
  const cookieSecret = typeof env.NEON_AUTH_COOKIE_SECRET === "string" ? env.NEON_AUTH_COOKIE_SECRET : "";

  if (!baseUrl || cookieSecret.length < 32) return false;

  try {
    const parsed = new URL(baseUrl);
    return parsed.protocol === "https:" && Boolean(parsed.hostname) && !parsed.username && !parsed.password && !parsed.search && !parsed.hash;
  } catch {
    return false;
  }
}

export function isPlatformAdmin(email, env = process.env) {
  if (typeof email !== "string" || !email.trim()) return false;
  const allowlist = typeof env.NILECARE_PLATFORM_ADMIN_EMAILS === "string"
    ? env.NILECARE_PLATFORM_ADMIN_EMAILS.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
    : [];
  return allowlist.includes(email.trim().toLowerCase());
}