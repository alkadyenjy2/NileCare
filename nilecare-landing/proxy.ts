import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "./lib/auth/server";

const PUBLIC_ROUTES = [
  "/",
  "/auth/sign-in",
  "/auth/unavailable",
  "/api/auth",
  "/api/lead",
  "/api/health",
  "/api/readiness",
  "/api/offer",
  "/api/paymob/intention",
  "/api/paymob/webhook",
  "/api/whatsapp/webhook",
  "/api/patient-intake",
  "/api/closer/dry-run",
];

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(route + "/"));
}

const auth = getAuth();
const authMiddleware = auth?.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: PUBLIC_ROUTES,
});

export default function proxy(request: NextRequest) {
  if (isPublicRoute(request.nextUrl.pathname)) return NextResponse.next();

  if (!authMiddleware) {
    return NextResponse.redirect(new URL("/auth/unavailable", request.url));
  }

  return authMiddleware(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
