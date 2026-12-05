import { NextResponse, type NextRequest } from "next/server";
import { setting } from "@/lib/settings";

/**
 * Headers every app response carries. The host's nginx adds HSTS only (server contract), so the app sets the
 * rest: no framing by other sites, no MIME sniffing, and a referrer that never leaks paths across origins.
 * A full content security policy is still open work. The Admin is its own repo and host (decision I-1), so
 * this site has no admin pages to keep apart.
 */
const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

/**
 * Marketplace pages may frame Bookshop's book widget (brief marketplace-bookshop-2026-12-04, M2) and, as every
 * other page already does, the site's own Firebase Auth domain (getAuth preloads its iframe on every page). Scoped
 * to these paths: a site-wide frame-src would need every page's frames listed first.
 */
function marketplaceCsp(): string {
  const host = /^[a-z0-9.-]+(:\d+)?$/i;
  const auth = setting("FIREBASE_AUTH_DOMAIN") ?? "";
  const emulator = setting("FIREBASE_AUTH_EMULATOR_HOST") ?? "";
  const sources = ["https://bookshop.org"];
  if (host.test(auth)) sources.push(`https://${auth}`);
  if (host.test(emulator)) sources.push(`http://${emulator}`);
  return `frame-ancestors 'none'; frame-src ${sources.join(" ")}`;
}

export function proxy(request: NextRequest) {
  // Unanchored: the path may still carry SITE_BASE_PATH.
  if (!/\/marketplace(\/|$)/.test(request.nextUrl.pathname)) return NextResponse.next({ headers: SECURITY_HEADERS });
  return NextResponse.next({ headers: { ...SECURITY_HEADERS, "Content-Security-Policy": marketplaceCsp() } });
}

export const config = {
  // Built assets and public files are served before the app.
  matcher: ["/((?!_next/|assets/|fonts/|media/|favicon\\.svg).*)"],
};
