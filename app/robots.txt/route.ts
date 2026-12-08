import { requestHost, robotsText } from "@/lib/seo";

// A route handler, not app/robots.ts: metadata routes get no request, so they can't see the host.
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return new Response(robotsText(requestHost(request.headers)), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache", Vary: "Host" },
  });
}
