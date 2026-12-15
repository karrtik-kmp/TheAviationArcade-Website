"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  OAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirebaseClient, syncFirebaseSession } from "@/lib/firebase-client";
import {
  audiences,
  safeAccountReturn,
  signInPath,
  type Audience,
  type CommunityRole,
} from "@/lib/account";
import { navigateTo, sitePath } from "@/lib/paths";
import { SiteLink } from "@/components/SiteLink";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeSlash } from "@phosphor-icons/react";

type Mode = "signin" | "signup" | "reset";

/** 48 px fields and 44 px text links, like the controls they replace. */
const field = "h-12";
const modeLink = "h-11 px-0 text-[13px] font-normal text-foreground underline decoration-brass underline-offset-4";
type ConfigState = "checking" | "ready" | "missing" | "error";

function errorCopy(error: unknown, emulator = false) {
  const code = (error as { code?: string })?.code;
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  )
    // The local emulator holds only the seeded test accounts; accounts on the real Firebase project are not there.
    return emulator
      ? "Email or password is incorrect. This local demo uses the Firebase emulator, which has only the seeded test accounts, not accounts from the live project."
      : "Email or password is incorrect.";
  if (code === "auth/email-already-in-use")
    return "An account already uses this email. Try signing in instead.";
  if (code === "auth/weak-password")
    return "Choose a password with at least 8 characters.";
  if (code === "auth/invalid-email") return "Enter a valid email address.";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request")
    return "The sign-in window was closed before it finished.";
  if (code === "auth/popup-blocked")
    return "Your browser blocked the sign-in window. Allow popups and try again.";
  if (code === "auth/account-exists-with-different-credential")
    return "This email already signs in another way. Use that to sign in.";
  if (code === "auth/too-many-requests")
    return "Too many attempts. Wait a little and try again.";
  return "We couldn’t complete that request. Please try again.";
}

const intro: Record<Audience, string> = {
  photographer: "Sign in to propose photos and track their review.",
  player:
    "Sign in to your Airplane Games account.",
};

const roleHint: Record<CommunityRole, string> = {
  photographer: "Share aviation photos",
  player: "Review progress and join the community",
};

/**
 * One sign-in form for every audience. The server decides where each sign-in
 * lands. With `roles`, the visitor picks which of them they're signing in as.
 */
export function AuthForm({
  audience,
  returnTo,
  roles,
}: {
  audience: Audience;
  /** Where to go for the initial `audience`; switching role goes to that role's home. */
  returnTo: string;
  roles?: readonly CommunityRole[];
}) {
  const [role, setRole] = useState<Audience>(audience);
  const [mode, setMode] = useState<Mode>("signin");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current !== mode) {
      headingRef.current?.focus();
      previousMode.current = mode;
    }
  }, [mode]);
  const destination = role === audience ? returnTo : audiences[role].home;
  const [configState, setConfigState] = useState<ConfigState>("checking");
  const [auth, setAuth] = useState<Auth | null>(null);
  const [emulator, setEmulator] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const fieldId = useId();
  const passwordId = `${fieldId}-password`;

  /**
   * Every switch between sign in, create account and reset starts with an empty, hidden password. A password
   * revealed on one form must never carry over as plain text into the next (the "password seen" bug): a
   * `type="text"` field shows the new password as it is typed, is ignored by password managers and can be
   * kept in the browser's ordinary form history.
   */
  function changeMode(next: Mode) {
    setMode(next);
    setPassword("");
    setShowPassword(false);
    setError("");
    setNotice("");
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [response, firebaseAuth] = await Promise.all([
          fetch(sitePath("/api/auth/config"), { cache: "no-store" }),
          getFirebaseClient(),
        ]);
        if (!response.ok)
          throw new Error("Firebase configuration is unavailable");
        const result = (await response.json()) as {
          configured?: boolean;
          emulatorUrl?: string | null;
        };
        if (!active) return;
        if (!result.configured || !firebaseAuth) {
          setConfigState("missing");
          return;
        }
        setAuth(firebaseAuth);
        setEmulator(Boolean(result.emulatorUrl));
        setConfigState("ready");
      } catch {
        if (active) setConfigState("error");
      }
    })();
    return () => {
      active = false;
    };
  }, [audience]);

  async function finishSignIn(user: User, signup = false, suffix = "") {
    const landing = await syncFirebaseSession(user, {
      audience: role,
      returnTo: safeAccountReturn(destination),
      signup,
    });
    navigateTo((landing ?? audiences[role].home) + suffix);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || configState !== "ready") return;
    // Hide the password before anything is sent, so the field is a password field again when the browser
    // looks at the submission (password managers, form history).
    flushSync(() => setShowPassword(false));
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const displayName = String(form.get("displayName") ?? "").trim();
    try {
      if (mode === "reset") {
        await sendPasswordResetEmail(auth, email);
        setNotice(
          "If an account exists for that email, a password reset link is on its way.",
        );
      } else if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        if (displayName) await updateProfile(credential.user, { displayName });
        await credential.user.getIdToken(true);
        let verificationFailed = false;
        try {
          await sendEmailVerification(credential.user);
        } catch {
          verificationFailed = true;
        }
        await finishSignIn(
          credential.user,
          true,
          verificationFailed ? "&verification_error=1" : "",
        );
      } else {
        const credential = await signInWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await finishSignIn(credential.user);
      }
    } catch (requestError) {
      if (
        mode === "reset" &&
        (requestError as { code?: string })?.code === "auth/user-not-found"
      )
        setNotice(
          "If an account exists for that email, a password reset link is on its way.",
        );
      else setError(errorCopy(requestError, emulator));
    } finally {
      setBusy(false);
    }
  }

  async function onProvider(which: "google" | "apple") {
    if (!auth || configState !== "ready") return;
    setBusy(true);
    setError("");
    setNotice("");
    let provider: GoogleAuthProvider | OAuthProvider;
    if (which === "apple") {
      // Sign in with Apple through Firebase (Services ID com.airplane.games.signin, ADR-0006 amendment 2026-11-27).
      provider = new OAuthProvider("apple.com");
      provider.addScope("email");
      provider.addScope("name");
    } else {
      provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
    }
    try {
      const credential = await signInWithPopup(auth, provider);
      await finishSignIn(credential.user);
    } catch (requestError) {
      setError(errorCopy(requestError, emulator));
    } finally {
      setBusy(false);
    }
  }

  const configured = configState === "ready";
  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "reset"
        ? "Reset your password"
        : "Sign in";
  const submitLabel =
    mode === "signup"
      ? "Create account"
      : mode === "reset"
        ? "Send reset link"
        : "Sign in";

  function chooseRole(next: CommunityRole) {
    setRole(next);
    setError("");
    // Keep the address shareable and correct on reload.
    window.history.replaceState(
      null,
      "",
      sitePath(signInPath(next, next === audience ? returnTo : null)),
    );
  }

  return (
    <section className="auth-card community-auth-card">
      <span className="eyebrow">
        {`Airplane Games · ${audiences[role].label}`}
      </span>
      <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      {roles && mode !== "reset" && (
        <fieldset className="auth-roles" disabled={busy}>
          <legend>I’m signing in as</legend>
          {roles.map((option) => (
            <label
              key={option}
              className={`auth-role${role === option ? " active" : ""}`}
            >
              <input
                type="radio"
                name="role"
                value={option}
                checked={role === option}
                onChange={() => chooseRole(option)}
              />
              <strong>{audiences[option].label}</strong>
              <small>{roleHint[option]}</small>
            </label>
          ))}
        </fieldset>
      )}
      <p className="auth-intro">
        {mode === "reset"
          ? "Enter the email address on your account and we’ll send a reset link if it exists."
          : mode === "signup"
            ? "Create an account to submit aviation photos and follow their review."
            : role === "photographer"
              ? "Sign in to submit your aviation photos."
              : intro[role]}
      </p>
      {emulator && (
        <Alert role="status">
          <AlertDescription>
            Local demo: accounts and email actions use the Firebase emulator.
            Google sign-in is simulated.
          </AlertDescription>
        </Alert>
      )}
      {configState === "missing" && (
        <Alert role="status">
          <AlertDescription>
            Sign-in is unavailable because Firebase is not configured for this
            site yet.
          </AlertDescription>
        </Alert>
      )}
      {configState === "error" && (
        <Alert variant="destructive">
          <AlertDescription>
            We couldn’t check sign-in setup. Reload this page to try again.
          </AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {mode !== "reset" && <button
        className="auth-apple"
        type="button"
        disabled={!configured || busy}
        onClick={() => void onProvider("apple")}
      >
        {/* Apple's logo is Apple's artwork: add it from developer.apple.com/design/resources, never a redrawn copy. */}
        <span className="auth-apple-label">Continue with Apple</span>
      </button>}
      {mode !== "reset" && <button
        className="auth-google"
        type="button"
        disabled={!configured || busy}
        onClick={() => void onProvider("google")}
      >
        {/* Google's standard "G" mark, unaltered, per the Sign in with Google branding guidelines. */}
        <svg className="auth-google-mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span className="auth-google-label">Continue with Google</span>
      </button>}
      {mode !== "reset" && <div className="auth-divider">
        <span>or use email</span>
      </div>}
      <form className="grid w-full gap-3.5" onSubmit={(event) => void onSubmit(event)}>
        <div className="grid gap-2">
          <Label htmlFor={`${fieldId}-email`}>Email address</Label>
          <Input
            id={`${fieldId}-email`}
            className={field}
            type="email"
            name="email"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            disabled={!configured || busy}
          />
        </div>
        {mode === "signup" && (
          <div className="grid gap-2">
            <Label htmlFor={`${fieldId}-name`}>
              Display name <small className="font-normal text-muted-foreground">Optional</small>
            </Label>
            <Input
              id={`${fieldId}-name`}
              className={field}
              type="text"
              name="displayName"
              autoComplete="name"
              maxLength={80}
              disabled={!configured || busy}
            />
          </div>
        )}
        {mode !== "reset" && (
          <div className="grid gap-2">
            <Label htmlFor={passwordId}>Password</Label>
            <div className="relative">
              <Input
                id={passwordId}
                className={`${field} pr-14`}
                aria-describedby={mode === "signup" ? `${passwordId}-hint` : undefined}
                type={showPassword ? "text" : "password"}
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                minLength={mode === "signup" ? 8 : undefined}
                required
                disabled={!configured || busy}
              />
              <Button variant="ghost" size="icon" className="absolute top-0.5 right-0.5 h-[calc(100%-4px)] w-11 text-muted-foreground" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)} disabled={!configured || busy}>
                {showPassword ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </Button>
            </div>
            {mode === "signup" && <small id={`${passwordId}-hint`} className="text-xs text-muted-foreground">Use at least 8 characters.</small>}
          </div>
        )}
        <Button
          className="h-12 w-full"
          type="submit"
          disabled={!configured || busy}
        >
          {busy ? "Please wait…" : submitLabel}
        </Button>
      </form>
      <div className="flex w-full flex-wrap justify-between gap-x-[18px] gap-y-2.5">
        {mode === "signin" && (
          <>
            <Button
              variant="link"
              className={modeLink}
              type="button"
              disabled={busy}
              onClick={() => changeMode("signup")}
            >
              Create an account
            </Button>
            <Button
              variant="link"
              className={modeLink}
              type="button"
              disabled={busy}
              onClick={() => changeMode("reset")}
            >
              Forgot password?
            </Button>
          </>
        )}
        {mode === "signup" && (
          <Button
            variant="link"
            className={modeLink}
            type="button"
            disabled={busy}
            onClick={() => changeMode("signin")}
          >
            Already have an account? Sign in
          </Button>
        )}
        {mode === "reset" && (
          <Button
            variant="link"
            className={modeLink}
            type="button"
            disabled={busy}
            onClick={() => changeMode("signin")}
          >
            Back to sign in
          </Button>
        )}
      </div>
      <SiteLink className="auth-back-link" href="/account">
        Back to my account
      </SiteLink>
    </section>
  );
}
