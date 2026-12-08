import { games } from "./catalog.ts";
import { legalPages } from "./legal.ts";
import { sitePath } from "./paths.ts";

/** The only host search engines may index. `www.` redirects to it; every other host is a dev or preview copy. */
export const PRODUCTION_HOST = "playairplanegames.com";
export const SITE_NAME = "The Aviation Arcade";

/** Information pages of `app/[page]` besides the legal ones (kept in step by tests/seo.test.mjs). */
const infoSlugs = ["get-the-app", "about", "how-to-play"];

/** The request host without port, lowercased. Fails closed: a missing or odd host is just "" (never indexable). */
export function requestHost(headers: Pick<Headers, "get">): string {
  // Host only: nginx sets it (`proxy_set_header Host $host`); X-Forwarded-Host would come from the visitor.
  const raw = headers.get("host") ?? "";
  return raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

export const isIndexableHost = (host: string) => host === PRODUCTION_HOST;

/** metadataBase: the apex for the production host, the request's own origin elsewhere (only for absolute URLs). */
export function siteOrigin(host: string): string {
  return isIndexableHost(host) || !/^[a-z0-9.-]+$/.test(host) || !host.includes(".")
    ? `https://${PRODUCTION_HOST}`
    : `https://${host}`;
}

/** App paths of the public static pages worth indexing (no account, sign-in, play, api, search or product pages). */
export function sitemapPaths(): string[] {
  return [
    "/",
    "/games",
    ...games.map((g) => `/games/${g.slug}`),
    "/plane-of-the-day",
    "/faq",
    "/marketplace",
    "/contribute",
    ...infoSlugs.map((s) => `/${s}`),
    ...legalPages.map((p) => p.path),
  ];
}

export function robotsText(host: string): string {
  if (!isIndexableHost(host)) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\n\nSitemap: https://${PRODUCTION_HOST}${sitePath("/sitemap.xml")}\n`;
}

/** The sitemap exists for the apex only; its URLs are always apex URLs. */
export function sitemapXml(): string {
  const origin = `https://${PRODUCTION_HOST}`;
  const urls = sitemapPaths().map((p) => `<url><loc>${origin}${sitePath(p)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
