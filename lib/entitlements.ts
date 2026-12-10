/**
 * The member's First Class Pass status (`GET /v1/me/entitlements`, openapi 0.40.0; `commerceToken` nullable since 0.52.0). The backend's
 * `commerceToken` is a store-binding token: it is parsed to keep the contract strict, then dropped.
 * Only `firstClassPass` and `firstClassUntil` ever reach the browser. Relative imports only.
 */
import { z } from "zod";
import { BackendError, BackendNotConnected, type BackendClient } from "./request/backend.ts";

/** openapi `Entitlements`, exactly: `additionalProperties: false`, every property required. */
export const entitlementsSchema = z
  .object({
    commerceToken: z.string().uuid().nullable(), // null for a Firebase Anonymous guest (0.52.0)
    firstClassPass: z.boolean(),
    firstClassUntil: z.string().datetime({ offset: true }).nullable(),
    productId: z.string().regex(/^[a-z0-9][a-z0-9._]{0,99}$/).nullable(),
    evaluatedAt: z.string().datetime({ offset: true }),
  })
  .strict();

/** What the account page may know. No token, no product id. */
export type PassStatus = { firstClassPass: boolean; firstClassUntil: string | null };
export type PassState =
  | { kind: "pass"; pass: PassStatus }
  | { kind: "unavailable" }
  /** No backend is configured: the page hides the section. */
  | { kind: "not-connected" };

export async function readPass(client: BackendClient): Promise<PassState> {
  try {
    const parsed = entitlementsSchema.safeParse(await client.getJson("/v1/me/entitlements"));
    if (!parsed.success) return { kind: "unavailable" };
    const { firstClassPass, firstClassUntil } = parsed.data;
    return { kind: "pass", pass: { firstClassPass, firstClassUntil } };
  } catch (error) {
    if (error instanceof BackendNotConnected) return { kind: "not-connected" };
    if (error instanceof BackendError) {
      // No player yet means no Pass.
      if (error.status === 404 && error.code === "player_not_found")
        return { kind: "pass", pass: { firstClassPass: false, firstClassUntil: null } };
      return { kind: "unavailable" };
    }
    throw error;
  }
}
