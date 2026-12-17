/**
 * Account deletion, backend half (NFR-07 gap C-3, wave 12-20): `DELETE /api/me` forwards to the game backend's
 * `DELETE /v1/me` (openapi `deleteAccount`: idempotent 204, erases backend data only) with the member's own token.
 * The browser deletes the Firebase user only after this answers ok (lib/account-deletion.ts). The router already
 * refuses guests, the demo account (403 DEMO_ACCOUNT) and a changed account (409 ACCOUNT_CHANGED). Relative imports only.
 */
import { HttpError, respond } from "../errors.ts";
import { BackendError, BackendNotConnected } from "./backend.ts";
import { route, type RouteContext } from "./router.ts";

async function deleteAccount(ctx: RouteContext<"member">) {
  try {
    await ctx.backend(ctx.principal.bearer).send("DELETE", "/v1/me", undefined);
  } catch (error) {
    if (error instanceof BackendNotConnected)
      throw new HttpError(503, "Account deletion needs the game backend, which is not connected to this website.", "BACKEND_NOT_CONNECTED");
    if (error instanceof BackendError) {
      if (error.status === 401) throw new HttpError(401, "Your sign-in has expired. Sign in again.", "SIGNED_OUT");
      if (error.status === 429) throw new HttpError(429, "Too many requests. Please wait a moment and try again.", "RATE_LIMITED");
      throw new HttpError(503, "Your account data couldn't be deleted right now. Nothing was deleted; please try again.", "BACKEND_UNAVAILABLE");
    }
    throw error;
  }
  return respond({ deleted: true });
}

export const accountRoutes = [route({ method: "DELETE", path: "me", audience: "member", mutation: true, run: deleteAccount })];
