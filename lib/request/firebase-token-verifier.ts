/** The production TokenVerifier: Firebase ID tokens checked against Google's keys (or the local emulator). */
import { decodeJwt, decodeProtectedHeader } from "jose";
import { verifyFirebaseToken, type FirebaseTokenOptions } from "../firebase-verifier.ts";
import { AuthUnavailable, type TokenVerifier } from "./principal.ts";

/**
 * True when Google's signing keys could not be fetched (network error, timeout, or a non-200 / unparseable key-set
 * answer, which jose throws as a plain JOSEError), so the token is unchecked rather than invalid.
 */
export function authServiceDown(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  return code === "ERR_JWKS_TIMEOUT" || code === "ERR_JOSE_GENERIC";
}

export function firebaseTokenVerifier(options: FirebaseTokenOptions): TokenVerifier {
  return {
    async verify(token) {
      try {
        decodeProtectedHeader(token);
        decodeJwt(token);
      } catch {
        return null;
      }
      try {
        return await verifyFirebaseToken(token, options);
      } catch (error) {
        if (authServiceDown(error)) throw new AuthUnavailable();
        return null;
      }
    },
  };
}
