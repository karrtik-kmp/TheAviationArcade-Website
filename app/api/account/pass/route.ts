import { currentPrincipal } from "@/lib/access";
import { readPass } from "@/lib/entitlements";
import { backendAs } from "@/lib/request/worker";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };

/** The signed-in member's First Class Pass status: `{ firstClassPass, firstClassUntil }` and nothing else. */
export async function GET(request: Request) {
  try {
    const member = await currentPrincipal();
    if (member.kind !== "member") return Response.json({ error: "Sign in to see your Pass." }, { status: 401, headers });
    // Account-change fence, as in lib/request/router.ts: grants nothing, only refuses a read begun under another account.
    const expected = request.headers.get("X-Account-Session");
    if (expected && expected !== member.sessionKey)
      return Response.json({ error: "Your signed-in account changed. Reload before continuing." }, { status: 409, headers });
    const state = await readPass(backendAs(member.bearer));
    return Response.json(state.kind === "pass" ? state.pass : { unavailable: state.kind === "unavailable" }, { headers });
  } catch {
    return Response.json({ unavailable: true }, { headers });
  }
}
