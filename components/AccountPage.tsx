"use client";

import {
  ArrowClockwise,
  ArrowRight,
  EnvelopeSimple,
  SignOut,
  UserCircle,
} from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  accountSignInPath,
  accountSignOutPath,
  audiences,
  safeAccountReturn,
} from "@/lib/account";
import {
  currentReturnPath,
  useAccountSession,
} from "@/components/AccountSession";
import { SiteLink } from "@/components/SiteLink";
import { ForumStanding } from "@/components/ForumStanding";
import { DeleteAccount } from "@/components/DeleteAccount";
import { useAdminWorkspaceUrl } from "@/components/AdminWorkspaceLink";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getFirebaseClient, syncFirebaseSession } from "@/lib/firebase-client";
import { sendEmailVerification } from "firebase/auth";
import { fencedSection, type AccountSection, type AccountView } from "@/lib/account-view";

type AccountPageProps = {
  view: AccountView | null;
  signedOutReturn?: boolean;
  verificationNotice?: boolean;
  verificationSendFailed?: boolean;
  returnTo?: string;
};

/** Account cards share the old panel's width and heading size; 44px controls keep touch targets. */
const accountCard = "w-full max-w-[700px]";
const accountHeading = "text-[clamp(30px,4vw,42px)]";
const control = "h-11";

/**
 * Server-rendered sections are shown only for the account AccountSession confirmed (account-change fence). A mismatch,
 * such as a sign-in in another tab, shows "Checking…" and asks the server for a fresh render once per account.
 */
function useFencedSection<K extends AccountSection>(view: AccountView | null, sessionKey: string | null, name: K) {
  const router = useRouter();
  const { section, refresh } = fencedSection(view, sessionKey, name);
  useEffect(() => {
    if (refresh) router.refresh();
  }, [refresh, sessionKey, router]);
  return section;
}

/** The member's Pass status. Hidden when the website has no backend; no purchase here (Stripe is not built). */
function PassSection({ view, sessionKey }: { view: AccountView | null; sessionKey: string | null }) {
  const pass = useFencedSection(view, sessionKey, "pass");
  if (pass?.status === "hidden") return null;
  const until = pass?.status === "ok" && pass.data.firstClassPass && pass.data.firstClassUntil ? new Date(pass.data.firstClassUntil) : null;
  return (
    <Card role="region" className={accountCard} aria-labelledby="pass-heading">
      <CardHeader>
        <span className="eyebrow">Membership</span>
        <CardTitle>
          <h2 id="pass-heading" className={accountHeading}>First Class Pass</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <CardDescription role="status">
          {!pass
            ? "Checking your Pass…"
            : pass.status === "unavailable"
              ? "Pass status unavailable right now."
              : pass.status === "ok" && pass.data.firstClassPass
                ? `Active${until && !Number.isNaN(until.getTime()) ? ` until ${until.toLocaleDateString(undefined, { dateStyle: "long" })}` : ""}.`
                : "No active Pass."}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

function ForumSection({ view, sessionKey }: { view: AccountView | null; sessionKey: string | null }) {
  const forum = useFencedSection(view, sessionKey, "forum");
  return forum?.status === "hidden" ? null : <ForumStanding forum={forum} sessionKey={sessionKey} />;
}

export function AccountPage({
  view,
  signedOutReturn = false,
  verificationNotice = false,
  verificationSendFailed = false,
  returnTo = "/account",
}: AccountPageProps) {
  const pathname = usePathname() || "/account";
  const { state, account, refresh } = useAccountSession();
  const adminWorkspace = useAdminWorkspaceUrl();
  const [here, setHere] = useState(safeAccountReturn(pathname));
  const [verificationState, setVerificationState] = useState<
    "idle" | "working" | "sent" | "error"
  >("idle");
  useEffect(() => setHere(currentReturnPath(pathname)), [pathname]);
  const stillSignedIn = state === "ready" && Boolean(account?.user);
  const refreshVerification = useCallback(async () => {
    setVerificationState("working");
    try {
      const auth = await getFirebaseClient();
      const user = auth?.currentUser;
      if (!user) throw new Error("No signed-in Firebase user is available.");
      await user.reload();
      await user.getIdToken(true);
      await syncFirebaseSession(user);
      await refresh();
      setVerificationState("idle");
    } catch {
      setVerificationState("error");
    }
  }, [refresh]);
  const resendVerification = useCallback(async () => {
    setVerificationState("working");
    try {
      const auth = await getFirebaseClient();
      if (!auth?.currentUser)
        throw new Error("No signed-in Firebase user is available.");
      await sendEmailVerification(auth.currentUser);
      setVerificationState("sent");
    } catch {
      setVerificationState("error");
    }
  }, []);

  return (
    <main id="main" className="account-page">
      <section className="account-hero">
        <span className="eyebrow">Airplane Games · The Aviation Arcade</span>
        <h1>My account</h1>
        <p>
          {account?.isStaff && adminWorkspace
            ? "Manage your access to the photography community and editorial workspace."
            : "Manage your access to the photography community and your player profile."}
        </p>
      </section>

      <div className="grid gap-6">
        {signedOutReturn && state === "ready" && (
          <Alert className={accountCard} role="status">
            <AlertDescription>
              {stillSignedIn
                ? "You are still signed in. Your session could not be cleared."
                : "You’re signed out."}
            </AlertDescription>
          </Alert>
        )}
        {verificationNotice &&
          state === "ready" &&
          account?.user &&
          !account.user.emailVerified && (
            <Alert className={accountCard} role="status">
              <AlertDescription>
                {verificationSendFailed
                  ? "Your account was created, but we couldn’t send a verification email. Use the resend option below to try again."
                  : "Check your inbox for a verification link. You can resend it or check again after verifying."}
              </AlertDescription>
            </Alert>
          )}
        {verificationNotice &&
          state === "ready" &&
          account?.user?.emailVerified &&
          safeAccountReturn(returnTo) !== "/account" && (
            <Alert className={accountCard} role={undefined}>
              <AlertDescription>
                <SiteLink className="text-link" href={safeAccountReturn(returnTo)}>
                  Continue
                </SiteLink>
              </AlertDescription>
            </Alert>
          )}

        {state === "loading" && (
          <Card className={accountCard} aria-live="polite">
            <CardContent className="flex items-center gap-2 text-muted-foreground">
              <span className="account-status-dot" /> Checking your account…
            </CardContent>
          </Card>
        )}
        {state === "error" && (
          <Card className={accountCard} role="alert">
            <CardHeader>
              <CardTitle>
                <h2 className={accountHeading}>Account status unavailable</h2>
              </CardTitle>
              <CardDescription>We couldn’t check your account just now. Try again to continue.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button variant="outline" className={control} type="button" onClick={() => void refresh()}>
                Retry
              </Button>
            </CardFooter>
          </Card>
        )}
        {state === "ready" && !account?.user && (
          <Card className={accountCard}>
            <CardHeader>
              <div className="mb-2 grid size-[54px] place-items-center rounded-full bg-secondary text-brass">
                <UserCircle size={30} />
              </div>
              <CardTitle>
                <h2 className={accountHeading}>Sign in to continue</h2>
              </CardTitle>
              <CardDescription>
                Use your account to view your photo submissions and player profile.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild className="h-12 px-[22px]">
                <SiteLink href={accountSignInPath(here)} target="_top">
                  Sign in <ArrowRight size={17} />
                </SiteLink>
              </Button>
            </CardFooter>
          </Card>
        )}
        {state === "ready" && account?.user && (
          <>
            <Card id="account-profile" className={accountCard}>
              <CardHeader>
                <span className="eyebrow">Signed in</span>
                <CardTitle>
                  <h2 className={accountHeading}>{account.user.displayName}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3.5">
                {account.user.emailVerified && <CardDescription role="status">Email verified.</CardDescription>}
                <CardDescription>
                  The player profile currently shows sample data. Linking it to your
                  Airplane Games app profile is coming soon; when available, we’ll
                  use your existing Callsign without creating a new one.
                </CardDescription>
                {!account.user.emailVerified && (
                  <Alert role={undefined}>
                    <AlertDescription className="grid gap-3">
                      <p>
                        Your email address is not verified yet. Verify it to keep your
                        account secure.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          className={control}
                          type="button"
                          disabled={verificationState === "working"}
                          onClick={() => void resendVerification()}
                        >
                          <EnvelopeSimple size={17} /> Resend verification
                        </Button>
                        <Button
                          variant="outline"
                          className={control}
                          type="button"
                          disabled={verificationState === "working"}
                          onClick={() => void refreshVerification()}
                        >
                          <ArrowClockwise size={17} /> I’ve verified
                        </Button>
                      </div>
                      {verificationState === "working" && (
                        <p role="status">Updating verification status…</p>
                      )}
                      {verificationState === "sent" && (
                        <p role="status">Verification email sent.</p>
                      )}
                      {verificationState === "error" && (
                        <p role="alert">
                          We couldn’t update verification right now. Please try again.
                        </p>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
              <CardFooter>
                <Button asChild variant="outline" className={control}>
                  <SiteLink href={accountSignOutPath()} target="_top">
                    <SignOut size={18} className="text-brass" /> Sign out
                  </SiteLink>
                </Button>
              </CardFooter>
            </Card>
            <PassSection view={view} sessionKey={account.sessionKey} />
            <ForumSection view={view} sessionKey={account.sessionKey} />
            <div className="account-destinations">
              <Card>
                <CardHeader>
                  <span className="eyebrow">Players</span>
                  <CardTitle>
                    <h2 className={accountHeading}>Player profile</h2>
                  </CardTitle>
                  <CardDescription>
                    Preview sample player stats. App profile linking is coming soon;
                    your existing Callsign will be used without creating a new name
                    tag.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <SiteLink className="text-link min-h-11" href={audiences.player.home}>
                    Open player profile <ArrowRight size={16} />
                  </SiteLink>
                </CardFooter>
              </Card>
              <Card>
                <CardHeader>
                  <span className="eyebrow">Photography community</span>
                  <CardTitle>
                    <h2 className={accountHeading}>Photo area</h2>
                  </CardTitle>
                  <CardDescription>
                    Send your aviation photos and see the ones you&apos;ve sent to
                    the Airplane Games photography collection.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <SiteLink className="text-link min-h-11" href="/contribute">
                    Open the photo area <ArrowRight size={16} />
                  </SiteLink>
                </CardFooter>
              </Card>
              {account.isStaff && adminWorkspace && (
                <Card>
                  <CardHeader>
                    <span className="eyebrow">For the editorial team</span>
                    <CardTitle>
                      <h2 className={accountHeading}>Editorial workspace</h2>
                    </CardTitle>
                    <CardDescription>Review photo proposals and manage the public collection.</CardDescription>
                  </CardHeader>
                  <CardFooter className="mt-auto">
                    <a className="text-link min-h-11" href={adminWorkspace}>
                      Open editor <ArrowRight size={16} />
                    </a>
                  </CardFooter>
                </Card>
              )}
            </div>
            {account.sessionKey && <DeleteAccount sessionKey={account.sessionKey} className={accountCard} />}
          </>
        )}
      </div>
    </main>
  );
}
