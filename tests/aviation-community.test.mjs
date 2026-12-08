import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMUNITY_FRESH_MS,
  COMMUNITY_STALE_MS,
  createAviationCommunityReader,
  groupByCategory,
  parseAviationCommunityPublic,
} from "../lib/aviation-community.ts";

const entry = (overrides = {}) => ({
  id: "e1",
  category: "simulators",
  name: "A Sim",
  description: "Line one.\n\nLine two.",
  links: [{ label: "Home", url: "https://example.com/" }],
  featured: false,
  ...overrides,
});
const doc = (entries = [entry()], overrides = {}) => ({
  format: "aviation-community.v1",
  version: 2,
  publishedAt: "2026-12-08T10:00:00.000Z",
  entries,
  ...overrides,
});
const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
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
const reader = (backend, c, extra = {}) =>
  createAviationCommunityReader({ baseUrl: () => "https://api.example/", fetch: backend.fetch, now: c.now, ...extra });

test("parse accepts the contract shape", () => {
  const entries = parseAviationCommunityPublic(doc());
  assert.equal(entries.length, 1);
  assert.equal(entries[0].links[0].url, "https://example.com/");
  assert.deepEqual(parseAviationCommunityPublic(doc([])), []);
});

test("parse refuses anything outside the contract", () => {
  const bad = [
    null,
    doc([], { format: "aviation-community.v2" }),
    doc([], { version: 0 }),
    { ...doc(), extra: 1 },
    doc([entry({ extra: 1 })]),
    doc([entry({ category: "weather" })]),
    doc([entry({ links: [{ label: "x", url: "http://example.com/" }] })]),
    doc([entry({ links: [{ label: "x", url: "javascript:alert(1)" }] })]),
    doc([entry({ links: [{ label: "x", url: "https://example.com/", rel: "a" }] })]),
    doc([entry({ links: Array.from({ length: 6 }, (_, i) => ({ label: "x", url: `https://e.com/${i}` })) })]),
    doc([entry({ links: [{ label: "x".repeat(61), url: "https://example.com/" }] })]),
    doc([entry({ links: [{ label: "x", url: `https://e.com/${"a".repeat(500)}` }] })]),
    doc([entry({ name: "Two\nlines" })]),
    doc([entry({ name: "x".repeat(121) })]),
    doc([entry({ description: "x".repeat(1001) })]),
    doc([entry({ featured: "yes" })]),
    doc([entry({ id: "Bad Id" })]),
    doc([entry(), entry()]),
    doc(Array.from({ length: 201 }, (_, i) => entry({ id: `e${i}` }))),
  ];
  for (const body of bad) assert.equal(parseAviationCommunityPublic(body), null, JSON.stringify(body)?.slice(0, 120));
});

test("groupByCategory uses the client labels in enum order and drops empty categories", () => {
  const groups = groupByCategory([
    entry({ id: "a", category: "travel-sites" }),
    entry({ id: "b", category: "plane-spotting" }),
    entry({ id: "c", category: "travel-sites" }),
  ]);
  assert.deepEqual(groups.map((g) => [g.label, g.entries.map((e) => e.id)]), [
    ["Plane Spotting", ["b"]],
    ["Travel Sites", ["a", "c"]],
  ]);
});

test("groupByCategory puts featured entries first and keeps the published order otherwise", () => {
  const groups = groupByCategory([
    entry({ id: "a" }),
    entry({ id: "b", featured: true }),
    entry({ id: "c" }),
    entry({ id: "d", featured: true }),
  ]);
  assert.deepEqual(groups[0].entries.map((e) => e.id), ["b", "d", "a", "c"]);
});

test("404 is the empty state, for both views", async () => {
  const backend = fakeBackend([json(404, { error: { code: "not_found" } }), json(404, {})]);
  const r = reader(backend, clock());
  assert.deepEqual(await r.list(), { state: "empty" });
  assert.deepEqual(await r.featured(), { state: "empty" });
});

test("no backend URL: empty, nothing fetched", async () => {
  const backend = fakeBackend([]);
  const r = createAviationCommunityReader({ baseUrl: () => "", fetch: backend.fetch });
  assert.deepEqual(await r.list(), { state: "empty" });
  assert.equal(backend.calls.length, 0);
});

test("full and featured are separate URLs, caches and ETags; 304 keeps each", async () => {
  const c = clock();
  const backend = fakeBackend([
    json(200, doc([entry(), entry({ id: "e2", featured: true })]), { ETag: '"full"' }),
    json(200, doc([entry({ id: "e2", featured: true })]), { ETag: '"full-featured"' }),
    new Response(null, { status: 304 }),
    new Response(null, { status: 304 }),
  ]);
  const r = reader(backend, c);
  assert.equal((await r.list()).entries.length, 2);
  assert.equal((await r.featured()).entries.length, 1);
  assert.equal(backend.calls[0].url, "https://api.example/v1/public/aviation-community");
  assert.equal(backend.calls[1].url, "https://api.example/v1/public/aviation-community?featured=true");
  assert.equal(backend.calls[1].headers["If-None-Match"], undefined);
  await r.list();
  assert.equal(backend.calls.length, 2, "fresh copies are not re-asked");
  c.advance(COMMUNITY_FRESH_MS);
  assert.equal((await r.list()).entries.length, 2);
  assert.equal((await r.featured()).entries.length, 1);
  assert.equal(backend.calls[2].headers["If-None-Match"], '"full"');
  assert.equal(backend.calls[3].headers["If-None-Match"], '"full-featured"');
});

test("an empty featured list is ok with no entries", async () => {
  const r = reader(fakeBackend([json(200, doc([]))]), clock());
  assert.deepEqual(await r.featured(), { state: "ok", entries: [] });
});

test("429 and 5xx keep the last good copy for a day, then unavailable", async () => {
  const c = clock();
  const backend = fakeBackend([json(200, doc()), json(429, {}, { "Retry-After": "30" }), json(503, {}), new Error("down")]);
  const r = reader(backend, c);
  await r.list();
  c.advance(COMMUNITY_FRESH_MS);
  assert.equal((await r.list()).state, "ok");
  c.advance(COMMUNITY_FRESH_MS);
  assert.equal((await r.list()).state, "ok");
  c.advance(COMMUNITY_STALE_MS);
  assert.deepEqual(await r.list(), { state: "unavailable" });
});

test("a failure with no copy is unavailable; a malformed body is a failure", async () => {
  const r = reader(fakeBackend([new Error("down")]), clock());
  assert.deepEqual(await r.list(), { state: "unavailable" });
  const c = clock();
  const r2 = reader(fakeBackend([json(200, { format: "aviation-community.v1" })]), c);
  assert.deepEqual(await r2.list(), { state: "unavailable" });
});

test("the visitor IP is forwarded", async () => {
  const backend = fakeBackend([json(200, doc())]);
  await reader(backend, clock(), { clientIp: async () => "203.0.113.7" }).list();
  assert.equal(backend.calls[0].headers["X-Forwarded-For"], "203.0.113.7");
  assert.equal(backend.calls[0].headers.Accept, "application/json");
});
