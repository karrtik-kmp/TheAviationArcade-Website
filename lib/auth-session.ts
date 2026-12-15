import { localAuthHost, productCookieName } from "./product-auth.ts";
import { authServiceDown } from "./request/firebase-token-verifier.ts";

/** The request body was not valid JSON. */
export class BadSignInBody extends Error {}
/** Firebase settings for this host are wrong: our fault, not the visitor's. */
export class SignInMisconfigured extends Error {}

export function sessionCookie(value: string, host: string, maxAge: number) {
  return `${productCookieName(host)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${localAuthHost(host) ? "" : "; Secure"}`;
}

export function signInFailure(error: unknown): { status: number; error: string } {
  if (error instanceof BadSignInBody) return { status: 400, error: "An ID token is required." };
  if (error instanceof SignInMisconfigured || authServiceDown(error))
    return { status: 503, error: "The sign-in service is unavailable. Please retry." };
  return { status: 401, error: "Your sign-in could not be verified. Please sign in again." };
}
