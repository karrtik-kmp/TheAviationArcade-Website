import test from "node:test";
import assert from "node:assert/strict";
import {
  CALLSIGN_PATTERN,
  commentPageSchema,
  createForumReader,
  failure,
  forumMember,
  isCursor,
  paragraphs,
  standingSchema,
  textLength,
  topicDetailSchema,
  viewerSchema,
} from "../lib/forum.ts";
import { BackendError } from "../lib/request/backend.ts";

const T = "2026-12-10T10:00:00.000Z";
const json = (status, body, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
function fakeBackend(responses) {
  const calls = [];
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url, headers: init.headers });
      const next = responses.shift();
      if (!next) throw new Error("no more responses");
      if (next instanceof Error) throw next;
      return next;
    },
  };
}
const clock = () => {
  let t = 1_000_000;
  return { now: () => t, advance: (ms) => (t += ms) };
};
const reader = (backend, c) => createForumReader({ baseUrl: () => "https://api.example/", fetch: backend.fetch, now: c.now });
const categories = { participationOpen: false, categories: [{ id: 1, slug: "aircraft-identification", name: "Aircraft Identification", position: 1, topicCount: 0, lastActivityAt: null }] };
const comment = (over = {}) => ({ id: 7, state: "visible", body: "Hello", callsign: "ACE1", publishedAt: T, likeCount: 2, ...over });

test("schemas are strict and take the contract's shapes", () => {
  assert.ok(commentPageSchema.safeParse({ comments: [comment(), { id: 8, state: "removed", publishedAt: T }], nextCursor: null, prevCursor: null }).success);
  assert.equal(commentPageSchema.safeParse({ comments: [{ ...comment(), extra: 1 }], nextCursor: null, prevCursor: null }).success, false);
  // A placeholder carries no text, author or reason.
  assert.equal(commentPageSchema.safeParse({ comments: [{ id: 8, state: "removed", publishedAt: T, body: "x" }], nextCursor: null, prevCursor: null }).success, false);
  const topic = { id: 3, slug: "first-topic", categorySlug: "aircraft-identification", title: "A topic", body: "Text", locked: false, commentCount: 0, lastActivityAt: T, createdAt: T, participationOpen: true };
  assert.ok(topicDetailSchema.safeParse(topic).success);
  assert.equal(topicDetailSchema.safeParse({ ...topic, slug: "Bad Slug" }).success, false);
  const viewer = { topicId: 3, participationOpen: true, canParticipate: false, blockedBy: "callsign_required", commentsNeedApproval: true, pending: null, recent: [], mine: [], liked: [7], truncated: false };
  assert.ok(viewerSchema.safeParse(viewer).success);
  assert.equal(viewerSchema.safeParse({ ...viewer, blockedBy: "nope" }).success, false);
  const standing = { participationOpen: true, emailVerified: true, callsign: null, canParticipate: false, blockedBy: "banned", commentsNeedApproval: true, pendingComment: null, removedComments: [], appeals: [],
    sanction: { id: 1, kind: "ban", reason: "Spam", startsAt: T, endsAt: null, appeal: null } };
  assert.ok(standingSchema.safeParse(standing).success);
});

test("public reads cache per URL, use ETag/304, keep a 404 for 30 s and the last good copy on 5xx", async () => {
  const c = clock();
  const backend = fakeBackend([
    json(200, categories, { ETag: '"a"' }),
    json(304, undefined),
    json(503, { error: { code: "unavailable" } }),
    json(404, { error: { code: "not_found" } }),
  ]);
  const r = reader(backend, c);
  assert.equal((await r.categories()).state, "ok");
  assert.equal((await r.categories()).state, "ok");
  assert.equal(backend.calls.length, 1, "fresh for 60 s");
  c.advance(61_000);
  assert.equal((await r.categories()).state, "ok");
  assert.equal(backend.calls[1].headers["If-None-Match"], '"a"');
  c.advance(61_000);
  assert.equal((await r.categories()).state, "ok", "a 503 keeps the last good copy");
  assert.deepEqual(await r.topic("aircraft-identification", "gone"), { state: "not_found" });
  assert.equal(backend.calls[3].url, "https://api.example/v1/public/forum/categories/aircraft-identification/topics/gone");
});

test("a body off the contract is unavailable, and there is no backend: unavailable", async () => {
  const r = reader(fakeBackend([json(200, { ...categories, extra: true })]), clock());
  assert.deepEqual(await r.categories(), { state: "unavailable" });
  const none = createForumReader({ baseUrl: () => "" });
  assert.deepEqual(await none.categories(), { state: "unavailable" });
});

test("comment pages pass the cursor or around through as given", async () => {
  const backend = fakeBackend([json(200, { comments: [], nextCursor: null, prevCursor: null }), json(200, { comments: [], nextCursor: null, prevCursor: null })]);
  const r = reader(backend, clock());
  await r.comments("c-one", "t-one", { after: "abc_DEF-1" });
  await r.comments("c-one", "t-one", { around: "42" });
  assert.match(backend.calls[0].url, /comments\?cursor=abc_DEF-1$/);
  assert.match(backend.calls[1].url, /comments\?around=42$/);
  assert.equal(isCursor("a/b"), false);
});

test("errors read the sibling extra: rate limit minutes, text max, sanction", () => {
  const rate = failure(new BackendError(429, "rate_limited", 120, { bucket: "hour", retryAfterSeconds: 125 }));
  assert.equal(rate.message, "Too many tries in a short time. Try again in 3 minutes.");
  assert.match(failure(new BackendError(422, "forum_text_invalid", undefined, { rule: "too_long", max: 2000 })).message, /2,000 characters/);
  const ban = failure(new BackendError(403, "forum_banned", undefined, { sanction: { id: 4, kind: "ban", reason: "Spam links", startsAt: T, endsAt: null } }));
  assert.equal(ban.sanction.reason, "Spam links");
  assert.match(failure(new BackendError(403, "callsign_required")).message, /Callsign/);
  assert.match(failure(new Error("boom")).message, /unavailable/);
});

test("member calls parse their answers; a first comment comes back pending", async () => {
  const client = {
    send: async (method, path, body) => {
      assert.equal(method, "POST");
      assert.equal(path, "/v1/me/forum/topics/3/comments");
      assert.deepEqual(body, { body: "Hi" });
      return { comment: comment({ state: "pending", publishedAt: null, body: "Hi" }) };
    },
  };
  const posted = await forumMember.post(client, 3, "Hi");
  assert.equal(posted.ok && posted.data.comment.state, "pending");
  const deleted = await forumMember.remove({ send: async () => null }, 7);
  assert.ok(deleted.ok, "204 has no body");
});

test("lengths count code points after NFC; paragraphs split on blank lines", () => {
  assert.equal(textLength("é"), 1);
  assert.equal(textLength("✈️"), 2);
  assert.equal(textLength("😀"), 1);
  assert.deepEqual(paragraphs("a\nb\n\n\nc"), [["a", "b"], ["c"]]);
});

test("a Callsign claim runs the sign-in handshake first, then the claim; errors read as words", async () => {
  const calls = [];
  const client = {
    send: async (method, path, body) => {
      calls.push([method, path, body]);
      return path === "/v1/me" ? { progress: {}, profile: { callsign: null, guest: false } } : { callsign: "SKYHAWK", claimedAt: T, changed: true };
    },
  };
  const result = await forumMember.claimCallsign(client, "skyhawk");
  assert.deepEqual(calls, [["PUT", "/v1/me", undefined], ["POST", "/v1/callsigns/claim", { callsign: "skyhawk" }]]);
  assert.equal(result.ok && result.data.callsign, "SKYHAWK");
  const refused = await forumMember.claimCallsign({ send: async (m, path) => { if (path !== "/v1/me") throw new BackendError(409, "callsign_taken"); return {}; } }, "ACE1");
  assert.equal(refused.ok, false);
  assert.match(refused.error.message, /taken/);
  assert.match(failure(new BackendError(422, "callsign_invalid")).message, /3 to 16 letters or digits/);
  assert.match(failure(new BackendError(426, "client_update_required")).message, /unavailable/);
});

test("the Callsign pre-check mirrors the backend's format", () => {
  for (const ok of ["ACE", "skyhawk22", "A1B2C3D4E5F6G7H8"]) assert.ok(CALLSIGN_PATTERN.test(ok), ok);
  for (const bad of ["AB", "A1B2C3D4E5F6G7H8I", "sky hawk", "ÄCE1", "ace-1"]) assert.equal(CALLSIGN_PATTERN.test(bad), false, bad);
});

test("a non-200 reply's body is cancelled, not left open", async () => {
  let cancelled = false;
  const body = new ReadableStream({ cancel: () => void (cancelled = true) });
  const backend = fakeBackend([new Response(body, { status: 404 })]);
  const result = await reader(backend, clock()).categories();
  assert.equal(result.state, "not_found");
  assert.equal(cancelled, true);
});
