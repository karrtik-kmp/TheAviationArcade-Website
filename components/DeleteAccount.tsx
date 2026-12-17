"use client";

import { useRef, useState } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from "firebase/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accountHeaders } from "@/lib/account";
import { deleteAccount, recentSignInMs } from "@/lib/account-deletion";
import { getFirebaseClient, logoutFirebase } from "@/lib/firebase-client";
import { navigateTo, sitePath } from "@/lib/paths";

type Step = "idle" | "confirm" | "reauth" | "working";

/** The server's session key for this Firebase user (lib/request/principal.ts), so the delete can't land on another account. */
async function sessionKeyOf(user: User, projectId: string | undefined) {
  const id = `firebase:${projectId}:${user.uid}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`airplane-games-site-session:${id}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * "Delete account" on the account page (NFR-07 gap C-3). Confirm, re-authenticate when Firebase needs a recent
 * sign-in, erase the backend data, then delete the Firebase user and sign out (lib/account-deletion.ts holds the
 * order). The server refuses the demo account and a changed account.
 */
export function DeleteAccount({ sessionKey, className }: { sessionKey: string; className?: string }) {
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [provider, setProvider] = useState<string>("password");
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function currentUser() {
    const auth = await getFirebaseClient();
    const user = auth?.currentUser;
    if (!user || (await sessionKeyOf(user, auth.app.options.projectId)) !== sessionKey)
      throw new Error("Your signed-in account changed. Reload before continuing.");
    return user;
  }

  /** `fresh`: a re-authentication just succeeded (Firebase may not update lastSignInTime for it). */
  async function run(fresh = false) {
    setStep("working");
    setError("");
    try {
      const user = await currentUser();
      const signedInAt = Date.parse(user.metadata.lastSignInTime ?? "");
      const result = await deleteAccount({
        recentSignIn: () => fresh || Date.now() - signedInAt < recentSignInMs,
        eraseBackend: async () => {
          const response = await fetch(sitePath("/api/me"), { method: "DELETE", headers: accountHeaders(sessionKey) });
          if (response.ok) return { ok: true };
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          return { ok: false, message: body.error ?? "Your account couldn't be deleted. Please try again." };
        },
        deleteFirebaseUser: async () => deleteUser(await currentUser()),
        signOut: logoutFirebase,
      });
      if (result.state === "deleted") {
        navigateTo("/", { replace: true });
        return;
      }
      if (result.state === "reauth") {
        setProvider(user.providerData[0]?.providerId ?? "password");
        setStep("reauth");
        return;
      }
      setError(result.message);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Your account couldn't be deleted. Please try again.");
    }
    setStep("confirm");
    headingRef.current?.focus();
  }

  async function reauthenticate(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const user = await currentUser();
      if (provider === "password") {
        if (!user.email) throw new Error("This account has no email address to confirm.");
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      } else {
        await reauthenticateWithPopup(user, provider === "apple.com" ? new OAuthProvider("apple.com") : new GoogleAuthProvider());
      }
      setPassword("");
    } catch (problem) {
      const code = (problem as { code?: string })?.code ?? "";
      setError(
        code === "auth/wrong-password" || code === "auth/invalid-credential"
          ? "That password isn't right."
          : code === "auth/popup-closed-by-user"
            ? "Sign-in was closed before it finished."
            : problem instanceof Error && !code
              ? problem.message
              : "We couldn't confirm it's you. Please try again.",
      );
      return;
    }
    await run(true);
  }

  return (
    <Card role="region" className={className} aria-labelledby="delete-account-heading">
      <CardHeader>
        <span className="eyebrow">Danger zone</span>
        <CardTitle>
          <h2 id="delete-account-heading" ref={headingRef} tabIndex={-1} className="text-[clamp(30px,4vw,42px)]">
            Delete account
          </h2>
        </CardTitle>
        <CardDescription>
          Deletes your Airplane Games account: your game progress, Miles and player data, and your sign-in. This can&apos;t
          be undone.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3.5">
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {step === "idle" && (
          <div>
            <Button variant="outline" className="h-11" type="button" onClick={() => setStep("confirm")}>
              Delete account
            </Button>
          </div>
        )}
        {(step === "confirm" || step === "working") && (
          <div className="grid gap-3">
            <p role="status">
              {step === "working" ? "Deleting your account…" : "Are you sure? Your account and its data will be deleted for good."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="h-11" type="button" disabled={step === "working"} onClick={() => void run()}>
                Yes, delete my account
              </Button>
              <Button
                variant="outline"
                className="h-11"
                type="button"
                disabled={step === "working"}
                onClick={() => {
                  setStep("idle");
                  setError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
        {step === "reauth" && (
          <form className="grid gap-3" onSubmit={(event) => void reauthenticate(event)}>
            <p role="status">For your security, confirm it&apos;s you before the account is deleted.</p>
            {provider === "password" && (
              <div className="grid gap-2">
                <Label htmlFor="delete-account-password">Password</Label>
                <Input
                  id="delete-account-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="h-11" type="submit">
                {provider === "password" ? "Confirm and delete" : `Continue with ${provider === "apple.com" ? "Apple" : "Google"} and delete`}
              </Button>
              <Button
                variant="outline"
                className="h-11"
                type="button"
                onClick={() => {
                  setStep("idle");
                  setError("");
                  setPassword("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
