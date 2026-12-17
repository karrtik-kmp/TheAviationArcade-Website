/**
 * The order of account deletion (NFR-07 gap C-3, wave 12-20): erase the backend data first, and delete the
 * Firebase user only if that answered ok. A failed backend call leaves the Firebase account untouched, so the
 * member can sign in and try again. `DELETE /v1/me` is idempotent, so a retry after a re-authentication is safe.
 * The steps are passed in so this runs under `node --test`. Relative imports only.
 */
export type DeletionSteps = {
  /** True when Firebase will accept a delete now (a sign-in within the last few minutes). */
  recentSignIn(): boolean;
  /** `DELETE /api/me` with the account fence; resolves to the server's error text when it refused. */
  eraseBackend(): Promise<{ ok: true } | { ok: false; message: string }>;
  deleteFirebaseUser(): Promise<void>;
  signOut(): Promise<void>;
};

export type DeletionResult =
  | { state: "deleted" }
  /** Sign in again, then call again. */
  | { state: "reauth" }
  | { state: "failed"; message: string; firebaseKept: boolean };

/** Firebase accepts a delete for about five minutes after a sign-in; ask again a little before that. */
export const recentSignInMs = 4 * 60 * 1000;

export async function deleteAccount(steps: DeletionSteps): Promise<DeletionResult> {
  // Re-authenticate before erasing anything, so the common case never stops half done.
  if (!steps.recentSignIn()) return { state: "reauth" };
  let erased;
  try {
    erased = await steps.eraseBackend();
  } catch {
    erased = { ok: false as const, message: "Your account couldn't be deleted. Check your connection and try again." };
  }
  if (!erased.ok) return { state: "failed", message: erased.message, firebaseKept: true };
  try {
    await steps.deleteFirebaseUser();
  } catch (error) {
    if ((error as { code?: unknown })?.code === "auth/requires-recent-login") return { state: "reauth" };
    return {
      state: "failed",
      message: "Your game data was deleted, but your sign-in account couldn't be removed. Please try again.",
      firebaseKept: true,
    };
  }
  // The user is gone; a failed cookie clear only leaves a dead session behind.
  await steps.signOut().catch(() => undefined);
  return { state: "deleted" };
}
