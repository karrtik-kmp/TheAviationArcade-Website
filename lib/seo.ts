import { games } from "./catalog.ts";
import { legalPages } from "./legal.ts";
import { sitePath } from "./paths.ts";

/** The only host search engines may index. `www.` redirects to it; every other host is a dev or preview copy. */
export const PRODUCTION_HOST = "playairplanegames.com";
export const SITE_NAME = "The Aviation Arcade";
/** The root description: the home page's and the fallback for any page without its own copy. */
export const SITE_DESCRIPTION =
  "Discover eight aviation games, explore Plane of the Day, and share your aviation photography.";

/** Information pages of `app/[page]` besides the legal ones (kept in step by tests/seo.test.mjs). */
const infoSlugs = ["get-the-app", "about", "how-to-play"];

/** The request host without port, lowercased. Fails closed: a missing or odd host is just "" (never indexable). */
export function requestHost(headers: Pick<Headers, "get">): string {
  // Host only: nginx sets it (`proxy_set_header Host $host`); X-Forwarded-Host would come from the visitor.
  const raw = headers.get("host") ?? "";
  return raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

export const isIndexableHost = (host: string) => host === PRODUCTION_HOST;

/**
 * Page metadata with its own Open Graph and Twitter title and description. Next shallow-merges `openGraph`
 * and `twitter`, so each page must repeat siteName and the share image or the root layout's are lost.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path?: string }) {
  const image = sitePath("/media/hero.jpg");
  // Canonical: the app path without its query, resolved against the root layout's metadataBase. Omitted for not-found fallbacks.
  const url = path === undefined ? undefined : sitePath(path);
  return {
    title,
    description,
    ...(url && { alternates: { canonical: url } }),
    openGraph: { type: "website" as const, siteName: SITE_NAME, title, description, url, images: [{ url: image }] },
    twitter: { card: "summary_large_image" as const, title, description, images: [image] },
  };
}

/** Plain text cut to `max` characters at a word boundary, with an ellipsis when it was cut. */
export function excerpt(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${at > 0 ? cut.slice(0, at) : cut}…`;
}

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
    "/plane-of-the-day/archive",
    "/faq",
    "/aviation-community",
    "/community",
    "/contact",
    "/marketplace",
    "/contribute",
    ...infoSlugs.map((s) => `/${s}`),
    ...legalPages.map((p) => p.path),
  ];
}

export function robotsText(host: string): string {
  if (!isIndexableHost(host)) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\nDisallow: ${sitePath("/api/")}\n\nSitemap: https://${PRODUCTION_HOST}${sitePath("/sitemap.xml")}\n`;
}

/** The sitemap exists for the apex only; its URLs are always apex URLs. */
export function sitemapXml(): string {
  const origin = `https://${PRODUCTION_HOST}`;
  const urls = sitemapPaths().map((p) => `<url><loc>${origin}${sitePath(p)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
