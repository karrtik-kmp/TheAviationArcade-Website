import assert from "node:assert/strict";
import { test } from "node:test";
import { errors } from "jose";
import {
  BadSignInBody,
  SignInMisconfigured,
  sessionCookie,
  signInFailure,
} from "../lib/auth-session.ts";
import { productCookieName } from "../lib/product-auth.ts";

test("session cookie is HttpOnly, Lax, Path=/, Secure off loopback", () => {
  const cookie = sessionCookie("tok", "playairplanegames.com", 3600);
  assert.equal(
    cookie,
    `${productCookieName("playairplanegames.com")}=tok; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600; Secure`,
  );
  // Secure is only dropped for loopback in a dev build, which plain node is not.
  assert.match(sessionCookie("", "localhost:5173", 0), /Max-Age=0; Secure$/);
});

test("sign-in errors map to 400, 503, 503 and 401", () => {
  assert.equal(signInFailure(new BadSignInBody()).status, 400);
  assert.equal(signInFailure(new SignInMisconfigured()).status, 503);
  assert.equal(signInFailure(new TypeError("fetch failed")).status, 503);
  assert.equal(signInFailure(new errors.JWTExpired("expired", {})).status, 401);
  assert.equal(signInFailure(new Error("Invalid Firebase ID token.")).status, 401);
});
