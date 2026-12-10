import { currentPrincipal } from "@/lib/access";
import { forumMember } from "@/lib/forum";
import { backendAs } from "@/lib/request/worker";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };

/** The signed-in member's forum standing (`GET /v1/me/forum/standing`, B-8): sanction, removals, appeals. Their own data only. */
export async function GET(request: Request) {
  const member = await currentPrincipal();
  if (member.kind !== "member") return Response.json({ error: "Sign in to see your community standing." }, { status: 401, headers });
  // Account-change fence, as in app/api/account/pass: refuses a read begun under another account.
  const expected = request.headers.get("X-Account-Session");
  if (expected && expected !== member.sessionKey)
    return Response.json({ error: "Your signed-in account changed. Reload before continuing." }, { status: 409, headers });
  const result = await forumMember.standing(backendAs(member.bearer));
  return result.ok ? Response.json({ standing: result.data }, { headers }) : Response.json({ unavailable: true }, { headers });
}
