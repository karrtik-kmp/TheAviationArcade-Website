import { isIndexableHost, requestHost, sitemapXml } from "@/lib/seo";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const host = requestHost(request.headers);
  // Non-indexable hosts have no sitemap (robots disallows them anyway).
  if (!isIndexableHost(host)) return new Response("Not found", { status: 404 });
  return new Response(sitemapXml(), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-cache", Vary: "Host" },
  });
}
