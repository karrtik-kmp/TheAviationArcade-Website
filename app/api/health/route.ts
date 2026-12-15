import { visitorIp } from "@/lib/visitor-ip";

/**
 * Liveness for the server's deploy and process manager: 200 whenever the process can serve. No auth. `visitorIp` says
 * whether nginx's `X-Real-IP` arrived: through nginx it must be true, or every visitor shares one rate-limit budget.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return Response.json({ ok: true, visitorIp: Boolean(visitorIp(request.headers)) }, { headers: { "Cache-Control": "no-store" } });
}
