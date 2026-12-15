import assert from "node:assert/strict";
import { test } from "node:test";
import { accountView, accountViewSchema, fencedSection, parseInclude } from "../lib/account-view.ts";
import { backendClient } from "../lib/request/backend.ts";
import { Bearer } from "../lib/request/principal.ts";

const T = "2026-12-08T10:00:00.000Z";
const entitlements = { commerceToken: "7c9e6679-7425-40de-944b-e07fc1f90ae7", firstClassPass: true, firstClassUntil: T, productId: "first_class_pass.monthly", evaluatedAt: T };
const standing = { participationOpen: true, emailVerified: true, callsign: "MAVERICK", canParticipate: true, blockedBy: null, commentsNeedApproval: false, pendingComment: null, removedComments: [], appeals: [], sanction: null };
const member = { kind: "member", userId: "firebase:p:u", email: "a@b.c", emailVerified: true, displayName: "Ace", staff: false, photographer: false, roles: {}, demo: false, sessionKey: "key-1", bearer: new Bearer("tok") };
const json = (status, value) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
/** A backend answering each path from `replies`; a missing path is a 503. */
const backend = (replies) => () =>
  backendClient({ baseUrl: "http://127.0.0.1:3000", fetch: async (url) => (replies[new URL(url).pathname] ?? (() => json(503, { error: { code: "down", message: "down", requestId: "r" } })))() }, new Bearer("tok"));
const both = ["pass", "forum"];

test("include accepts pass, forum or both, and nothing else", () => {
  assert.deepEqual(parseInclude(null), []);
  assert.deepEqual(parseInclude("pass,forum"), both);
  for (const raw of ["roles", "pass,pass", "pass,", " pass"]) assert.equal(parseInclude(raw), null, raw);
});

test("a member's sections come back in one server-checked view", async () => {
  const view = await accountView(member, both, backend({ "/v1/me/entitlements": () => json(200, entitlements), "/v1/me/forum/standing": () => json(200, standing) }));
  assert.deepEqual(view, {
    user: { displayName: "Ace", emailVerified: true },
    isStaff: false,
    sessionKey: "key-1",
    pass: { status: "ok", data: { firstClassPass: true, firstClassUntil: T } },
    forum: { status: "ok", data: standing },
  });
  assert.ok(!JSON.stringify(view).includes("commerceToken") && !JSON.stringify(view).includes("first_class_pass"));
});

test("each section fails on its own", async () => {
  const view = await accountView(member, both, backend({ "/v1/me/forum/standing": () => json(200, standing) }));
  assert.deepEqual(view.pass, { status: "unavailable" });
  assert.equal(view.forum.status, "ok");
  const offContract = await accountView(member, ["forum"], backend({ "/v1/me/forum/standing": () => json(200, { ...standing, extra: 1 }) }));
  assert.deepEqual(offContract.forum, { status: "unavailable" });
});

test("no backend hides the sections; a guest gets hidden sections, not an error", async () => {
  const offline = await accountView(member, both, () => null);
  assert.deepEqual([offline.pass, offline.forum], [{ status: "hidden" }, { status: "hidden" }]);
  const guest = await accountView({ kind: "guest" }, both, () => assert.fail("a guest never reaches the backend"));
  assert.deepEqual(guest, { user: null, isStaff: false, sessionKey: null, pass: { status: "hidden" }, forum: { status: "hidden" } });
  assert.deepEqual(await accountView({ kind: "guest" }, [], () => null), { user: null, isStaff: false, sessionKey: null });
});

test("the demo account gets its view like any member", async () => {
  const view = await accountView({ ...member, demo: true }, ["pass"], () => null);
  assert.equal(view.user.displayName, "Ace");
});

test("the view schema refuses a leaked commerce token", () => {
  const leaked = { user: null, isStaff: false, sessionKey: null, pass: { status: "ok", data: { firstClassPass: true, firstClassUntil: null, commerceToken: entitlements.commerceToken } } };
  assert.equal(accountViewSchema.safeParse(leaked).success, false);
});

test("backend answers map as the Backend review set them (contract 0.63.0)", async () => {
  const err = (status, code) => () => json(status, { error: { code, message: code, requestId: "r" } });
  // A website-only account that never played has no Pass, not an unavailable one.
  const neverPlayed = await accountView(member, ["pass"], backend({ "/v1/me/entitlements": err(404, "player_not_found") }));
  assert.deepEqual(neverPlayed.pass, { status: "ok", data: { firstClassPass: false, firstClassUntil: null } });
  for (const [status, code] of [[426, "client_update_required"], [429, "rate_limited"], [503, "unavailable"]]) {
    const view = await accountView(member, both, backend({ "/v1/me/entitlements": err(status, code), "/v1/me/forum/standing": err(status, code) }));
    assert.deepEqual([view.pass, view.forum], [{ status: "unavailable" }, { status: "unavailable" }], `${status}`);
  }
});

test("the page shows a section only for the confirmed account, and unavailable when sign-in could not be checked", async () => {
  // No view: show unavailable at once, never a refresh that would loop on "Checking…".
  assert.deepEqual(fencedSection(null, "key-1", "pass"), { section: { status: "unavailable" }, refresh: false });
  const view = await accountView(member, ["pass"], () => null);
  assert.deepEqual(fencedSection(view, "key-1", "pass"), { section: { status: "hidden" }, refresh: false });
  // Another account: show nothing yet and refresh.
  assert.deepEqual(fencedSection(view, "key-2", "pass"), { section: undefined, refresh: true });
});
