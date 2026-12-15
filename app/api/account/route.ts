import { currentPrincipal } from "@/lib/access";
import { accountView, parseInclude } from "@/lib/account-view";
import { setting } from "@/lib/settings";
import { backendAs } from "@/lib/request/worker";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };

/**
 * The account lookup: `GET /api/account` for who is signed in, `?include=pass,forum` to add the First Class Pass and
 * the forum standing. A guest gets 200 with `user: null` and hidden sections. `X-Account-Session`, when sent, refuses a
 * read begun under another account (409); it grants nothing.
 */
export async function GET(request: Request) {
  const include = parseInclude(new URL(request.url).searchParams.get("include"));
  if (!include)
    return Response.json({ error: "Use include=pass, forum or both.", code: "INCLUDE_INVALID" }, { status: 400, headers });
  try {
    const principal = await currentPrincipal();
    const expected = request.headers.get("X-Account-Session");
    if (expected && expected !== (principal.kind === "member" ? principal.sessionKey : ""))
      return Response.json(
        { error: "Your signed-in account changed. Reload before continuing.", code: "ACCOUNT_CHANGED" },
        { status: 409, headers },
      );
    const view = await accountView(principal, include, (member) =>
      setting("GAME_API_BASE_URL") ? backendAs(member.bearer) : null,
    );
    return Response.json(view, { headers });
  } catch {
    // Sign-in could not be checked (AuthUnavailable) or the view failed its own schema.
    return Response.json(
      { error: "Your account status could not be checked. Please try again.", code: "ACCOUNT_UNAVAILABLE" },
      { status: 503, headers },
    );
  }
}
