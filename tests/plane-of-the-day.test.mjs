import test from "node:test";
import assert from "node:assert/strict";
import {
  buildArchiveSearch,
  createPlaneOfTheDayCache,
  createPlaneOfTheDayGallery,
  EXTERNAL_REL,
  instagramUrl,
  parsePlaneOfTheDay,
  parsePlaneOfTheDayArchive,
  POTD_FRESH_MS,
  POTD_STALE_MS,
  splitToday,
  toFeaturedPhoto,
} from "../lib/plane-of-the-day.ts";
import { dispatch } from "../lib/request/router.ts";
import { routes } from "../lib/request/routes.ts";

const T0 = Date.parse("2026-11-27T12:00:00.000Z");
const licence = (overrides = {}) => ({
  credit: "A. Pilot",
  licenceName: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
  sourceUrl: "https://example.org/photo",
  attributionText: null,
  creditRequired: true,
  ...overrides,
});
const image = (overrides = {}) => ({
  mediaId: "med-7",
  version: 1,
  sha256: "a".repeat(64),
  url: "https://cdn.example/med-7.jpg?token=x",
  expiresAt: new Date(T0 + 24 * 3600 * 1000).toISOString(),
  reason: null,
  contentType: "image/jpeg",
  width: 1600,
  height: 1067,
  licence: licence(),
  ...overrides,
});
const feature = (overrides = {}) => ({
  id: "ed-12",
  date: "2026-11-27",
  title: "Threshold",
  aircraft: "Boeing 757",
  photographer: "Staff-typed name",
  instagram: "@someone",
  description: "A familiar aircraft from a different angle.",
  image: image(),
  ...overrides,
});
const body = (features = [feature()], day = "2026-11-27") => ({ day, features });

function fakeBackend(responses) {
  const calls = [];
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url, init });
      const next = responses.shift();
      if (!next) throw new Error("no more responses");
      if (next instanceof Error) throw next;
      if (typeof next === "function") return next(init);
      return next;
    },
  };
}
const json = (status, payload, headers = {}) =>
  new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json", ...headers } });
const clock = () => {
  let t = T0;
  return { now: () => t, advance: (ms) => (t += ms) };
};
const cacheWith = (backend, c, extra = {}) =>
  createPlaneOfTheDayCache({ baseUrl: () => "https://api.example/", fetch: backend.fetch, now: c.now, ...extra });

// ===== Contract parse =====

test("parse accepts the 0.33.0 shape and drops its staff photographer and ungated instagram", () => {
  const parsed = parsePlaneOfTheDay(body());
  assert.equal(parsed.day, "2026-11-27");
  const [f] = parsed.features;
  assert.equal(f.image.licence.credit, "A. Pilot");
  assert.deepEqual([f.airport, f.photographer, f.photographerLink, f.instagram], [null, "", null, ""]);
  assert.ok(!JSON.stringify(parsed).includes("someone"), "instagram never leaves the reader");
  assert.ok(!JSON.stringify(parsed).includes("Staff-typed"), "photographer never leaves the reader");
});

const current = (overrides = {}) =>
  feature({
    photographer: "Jane Spotter",
    airport: "EGLL",
    photographerLink: { name: "Jane Spotter", url: "https://example.org/jane" },
    ...overrides,
  });

test("parse accepts the 0.41.0 shape and keeps the photographer's public fields", () => {
  const [f] = parsePlaneOfTheDay(body([current()])).features;
  assert.deepEqual(Object.keys(f).sort(), [
    "aircraft", "airport", "date", "description", "featured", "id", "image", "instagram", "manufacturer", "model", "photographer",
    "photographerLink", "title", "variant",
  ]);
  assert.deepEqual([f.manufacturer, f.model, f.variant, f.featured], [null, null, null, false], "before 0.56.0: none, not featured");
  assert.equal(f.airport, "EGLL");
  assert.equal(f.photographer, "Jane Spotter");
  assert.deepEqual(f.photographerLink, { name: "Jane Spotter", url: "https://example.org/jane" });
  assert.equal(f.instagram, "@someone");
  const [g] = parsePlaneOfTheDay(body([current({ airport: null, photographerLink: null, instagram: "" })])).features;
  assert.deepEqual([g.airport, g.photographerLink, g.instagram], [null, null, ""]);
});

test("parse refuses a 0.41.0 feature off the contract", () => {
  for (const bad of [
    { airport: "egll" },
    { airport: "EG" },
    { photographerLink: { name: "", url: "https://x.org" } },
    { photographerLink: { name: "J", url: "javascript:alert(1)" } },
    { photographerLink: { name: "J", url: "https://x.org", extra: 1 } },
    { instagram: "someone" },
    { photographer: "x".repeat(101) },
  ])
    assert.equal(parsePlaneOfTheDay(body([current(bad)])), null, JSON.stringify(bad));
  const { photographerLink, ...partial } = current();
  assert.equal(parsePlaneOfTheDay(body([partial])), null, "airport without photographerLink is neither shape");
});

const t47 = (overrides = {}) => current({ manufacturer: "Boeing", model: "757", variant: "757-200", featured: true, ...overrides });

test("parse accepts the 0.56.0 shape: effective aircraft text and the featured label", () => {
  const [f] = parsePlaneOfTheDay(body([t47()])).features;
  assert.deepEqual([f.manufacturer, f.model, f.variant, f.featured], ["Boeing", "757", "757-200", true]);
  assert.deepEqual(toFeaturedPhoto(f).manufacturer, "Boeing");
  const [g] = parsePlaneOfTheDay(body([t47({ manufacturer: null, model: null, variant: null, featured: false })])).features;
  assert.deepEqual([g.manufacturer, g.model, g.variant, g.featured], [null, null, null, false]);
  assert.equal(parsePlaneOfTheDayArchive(archiveBody([t47()])).features[0].featured, true, "the archive carries them too");
  for (const bad of [{ manufacturer: "" }, { model: "x".repeat(101) }, { variant: 7 }, { featured: "yes" }, { featured: null }])
    assert.equal(parsePlaneOfTheDay(body([t47(bad)])), null, JSON.stringify(bad));
  // 0.58.0 fix: a submission without an airport still shows its public name, link and consented handle.
  const [h] = parsePlaneOfTheDay(body([t47({ airport: null, instagram: "@someone" })])).features;
  assert.deepEqual([h.airport, h.photographer, h.photographerLink?.name, h.instagram], [null, "Jane Spotter", "Jane Spotter", "@someone"]);
  const { featured, ...partial } = t47();
  assert.equal(parsePlaneOfTheDay(body([partial])), null, "aircraft text without featured is no shape");
  assert.equal(parsePlaneOfTheDay(body([{ ...t47(), galleryOrder: 1 }])), null, "galleryOrder is never public");
});

test("today is picked by date, not by position: the backend's list is in gallery order from 0.56.0", () => {
  const a = { id: "a", date: "2026-11-20" }, b = { id: "b", date: "2026-11-27" }, c = { id: "c", date: "2026-11-25" };
  assert.deepEqual(splitToday([a, b, c], "2026-11-27"), { top: b, rest: [a, c] }, "the rest keep the backend order");
  assert.deepEqual(splitToday([a, c], "2026-11-27"), { top: c, rest: [a] }, "no feature today: the newest");
  const c2 = { id: "c2", date: "2026-11-25" };
  assert.equal(splitToday([a, c, c2], "2026-11-27").top, c, "equal dates: the first in gallery order");
  assert.deepEqual(splitToday([], "2026-11-27"), { top: null, rest: [] });
});

test("/api/featured picks today's feature even when gallery order puts it later", async () => {
  const parsed = parsePlaneOfTheDay(body([t47({ id: "ed-3", date: "2026-11-20" }), t47({ id: "ed-12" }), t47({ id: "ed-4", date: "2026-11-24", featured: false })]));
  const res = await featuredRoute({ state: "ok", ...parsed }).call();
  assert.equal(res.body.featured.id, "ed-12");
  assert.deepEqual(res.body.archive.map((p) => [p.id, p.featured]), [["ed-3", true], ["ed-4", false]]);
  assert.equal(res.body.featured.variant, "757-200");
});

test("parse accepts an empty list", () => {
  assert.deepEqual(parsePlaneOfTheDay(body([])), { day: "2026-11-27", features: [] });
});

test("parse accepts a null image link (no CDN) and a fully null licence (dev waiver)", () => {
  const nullLink = image({ url: null, expiresAt: null, reason: "cdn_not_configured" });
  const nullLicence = licence({ credit: null, licenceName: null, licenceUrl: null, sourceUrl: null, creditRequired: false });
  const [a, b] = parsePlaneOfTheDay(body([feature({ image: nullLink }), feature({ id: "ed-13", image: image({ licence: nullLicence }) })])).features;
  assert.equal(a.image.url, null);
  assert.equal(a.image.expiresAt, null);
  assert.deepEqual(b.image.licence, { credit: null, licenceName: null, licenceUrl: null, sourceUrl: null, attributionText: null });
});

test("parse drops links the page may not show (http) without failing the body", () => {
  const [f] = parsePlaneOfTheDay(
    body([feature({ image: image({ url: "http://cdn.example/x.jpg", licence: licence({ sourceUrl: "http://example.org" }) }) })]),
  ).features;
  assert.equal(f.image.url, null, "an http image would be mixed content");
  assert.equal(f.image.licence.sourceUrl, null);
  assert.equal(f.image.licence.licenceUrl, "https://creativecommons.org/licenses/by/4.0/");
});

test("parse refuses anything outside the contract", () => {
  const bad = [
    null,
    [],
    "text",
    { day: "2026-11-27" },
    { ...body(), extra: 1 },
    body([], "27-11-2026"),
    body(Array.from({ length: 101 }, (_, i) => feature({ id: `ed-${i + 1}` }))),
    body([{ ...feature(), extra: 1 }]),
    body([(({ instagram, ...rest }) => rest)(feature())]),
    body([feature({ id: "12" })]),
    body([feature({ id: "ed-012" })]),
    body([feature({ date: "today" })]),
    body([feature({ title: 7 })]),
    body([feature({ instagram: null })]),
    body([feature({ image: null })]),
    body([feature({ image: image({ mediaId: "med-0" }) })]),
    body([feature({ image: image({ version: 0 }) })]),
    body([feature({ image: image({ sha256: "A".repeat(64) }) })]),
    body([feature({ image: image({ contentType: "image/gif" }) })]),
    body([feature({ image: image({ width: 0 }) })]),
    body([feature({ image: image({ height: 4097 }) })]),
    body([feature({ image: image({ url: null }) })]),
    body([feature({ image: image({ url: null, expiresAt: null, reason: null }) })]),
    body([feature({ image: image({ reason: "cdn_not_configured" }) })]),
    body([feature({ image: image({ url: "not a url" }) })]),
    body([feature({ image: image({ expiresAt: "soon" }) })]),
    body([feature({ image: image({ licence: null }) })]),
    body([feature({ image: image({ licence: { ...licence(), extra: 1 } }) })]),
    body([feature({ image: image({ licence: licence({ credit: "" }) }) })]),
    body([feature({ image: image({ licence: licence({ credit: "x".repeat(201) }) }) })]),
    body([feature({ image: image({ licence: licence({ licenceUrl: "javascript:alert(1)" }) }) })]),
    body([feature({ image: image({ licence: licence({ creditRequired: "yes" }) }) })]),
  ];
  for (const [i, value] of bad.entries()) assert.equal(parsePlaneOfTheDay(value), null, `case ${i}`);
});

// ===== Cache =====

test("asks the backend with the time zone, then serves from cache inside the fresh window", async () => {
  const backend = fakeBackend([json(200, body())]);
  const c = clock();
  const get = cacheWith(backend, c);
  const first = await get("Europe/London", "2026-11-27");
  assert.equal(first.state, "ok");
  assert.equal(first.features[0].id, "ed-12");
  assert.equal(backend.calls[0].url, "https://api.example/v1/public/plane-of-the-day?timeZone=Europe%2FLondon");
  assert.equal(backend.calls[0].init.redirect, "manual");
  c.advance(POTD_FRESH_MS - 1);
  assert.equal((await get("Europe/London", "2026-11-27")).state, "ok");
  assert.equal(backend.calls.length, 1);
});

test("the cache key is the viewer's day: two zones on the same day share one request", async () => {
  const backend = fakeBackend([json(200, body())]);
  const get = cacheWith(backend, clock());
  await get("Europe/London", "2026-11-27");
  await get("Africa/Lagos", "2026-11-27");
  assert.equal(backend.calls.length, 1);
});

test("one request in flight for concurrent guests", async () => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const backend = fakeBackend([async () => (await gate, json(200, body()))]);
  const get = cacheWith(backend, clock());
  const pending = [get("UTC", "2026-11-27"), get("UTC", "2026-11-27"), get("UTC", "2026-11-27")];
  release();
  const results = await Promise.all(pending);
  assert.equal(backend.calls.length, 1);
  assert.ok(results.every((r) => r.state === "ok"));
});

test("an empty list is a normal answer, not a failure", async () => {
  const get = cacheWith(fakeBackend([json(200, body([]))]), clock());
  assert.deepEqual(await get("UTC", "2026-11-27"), { state: "ok", day: "2026-11-27", features: [] });
});

test("429 with a stale copy: the copy is served and Retry-After is honoured", async () => {
  const backend = fakeBackend([json(200, body()), json(429, { error: "slow down" }, { "Retry-After": "300" }), json(200, body([]))]);
  const c = clock();
  const get = cacheWith(backend, c);
  await get("UTC", "2026-11-27");
  c.advance(POTD_FRESH_MS);
  const stale = await get("UTC", "2026-11-27");
  assert.equal(stale.state, "ok");
  assert.equal(stale.features.length, 1, "the last good copy");
  await new Promise((resolve) => setImmediate(resolve));
  c.advance(299 * 1000);
  await get("UTC", "2026-11-27");
  assert.equal(backend.calls.length, 2, "no request before Retry-After");
  c.advance(1000);
  await get("UTC", "2026-11-27"); // the old copy at once; the refresh runs behind it
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal((await get("UTC", "2026-11-27")).features.length, 0);
  assert.equal(backend.calls.length, 3);
});

test("5xx and a malformed body keep the stale copy; with no copy the read is unavailable", async () => {
  const c = clock();
  const empty = cacheWith(fakeBackend([json(503, {}), json(200, { day: "x" })]), c);
  assert.deepEqual(await empty("UTC", "2026-11-27"), { state: "unavailable" });
  c.advance(POTD_FRESH_MS);
  assert.deepEqual(await empty("UTC", "2026-11-27"), { state: "unavailable" });

  const backend = fakeBackend([json(200, body()), json(500, {}), json(200, { nope: true })]);
  const get = cacheWith(backend, c);
  await get("UTC", "2026-11-27");
  for (let i = 0; i < 2; i++) {
    c.advance(POTD_FRESH_MS);
    assert.equal((await get("UTC", "2026-11-27")).features[0].id, "ed-12");
  }
});

test("a stale copy is dropped after a day", async () => {
  const backend = fakeBackend([json(200, body()), ...Array.from({ length: 30 }, () => json(503, {}))]);
  const c = clock();
  const get = cacheWith(backend, c);
  await get("UTC", "2026-11-27");
  c.advance(POTD_STALE_MS);
  assert.deepEqual(await get("UTC", "2026-11-27"), { state: "unavailable" });
});

test("a timeout counts as a failure and is retried after the fresh window", async () => {
  const hang = (init) =>
    new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason)));
  const backend = fakeBackend([hang, json(200, body())]);
  const c = clock();
  const get = cacheWith(backend, c, { timeoutMs: 20 });
  assert.deepEqual(await get("UTC", "2026-11-27"), { state: "unavailable" });
  await get("UTC", "2026-11-27");
  assert.equal(backend.calls.length, 1, "no retry inside the fresh window");
  c.advance(POTD_FRESH_MS);
  assert.equal((await get("UTC", "2026-11-27")).state, "ok");
});

test("a stale copy past an image link's expiry serves no image, never the dead link", async () => {
  const soon = new Date(T0 + 2 * 60 * 1000).toISOString();
  const backend = fakeBackend([json(200, body([feature({ image: image({ expiresAt: soon }) })])), json(503, {}), json(503, {})]);
  const c = clock();
  const get = cacheWith(backend, c);
  assert.ok((await get("UTC", "2026-11-27")).features[0].image.url);
  c.advance(POTD_FRESH_MS);
  assert.ok((await get("UTC", "2026-11-27")).features[0].image.url, "still valid");
  c.advance(POTD_FRESH_MS);
  const after = (await get("UTC", "2026-11-27")).features[0];
  assert.equal(after.image.url, null);
  assert.equal(after.title, "Threshold", "the feature itself stays");
});

test("a stale copy across midnight: the new day falls back to the last copy, labelled with the new day", async () => {
  const backend = fakeBackend([json(200, body()), json(503, {}), json(200, body([], "2026-11-28"))]);
  const c = clock();
  const get = cacheWith(backend, c);
  await get("UTC", "2026-11-27");
  c.advance(12 * 3600 * 1000);
  const fallback = await get("UTC", "2026-11-28");
  assert.equal(backend.calls.length, 2, "the new day asks the backend");
  assert.equal(fallback.day, "2026-11-28", "never yesterday's day, so yesterday's feature is not called today's");
  assert.equal(fallback.features[0].date, "2026-11-27");
  c.advance(POTD_FRESH_MS);
  assert.deepEqual(await get("UTC", "2026-11-28"), { state: "ok", day: "2026-11-28", features: [] }, "its own answer wins");
});

test("a backend already on the next day: labelled with the viewer's day, tomorrow's feature left out", async () => {
  const early = body([feature({ id: "ed-13", date: "2026-11-28" }), feature()], "2026-11-28");
  const get = cacheWith(fakeBackend([json(200, early)]), clock());
  const result = await get("UTC", "2026-11-27");
  assert.equal(result.day, "2026-11-27");
  assert.deepEqual(result.features.map((f) => f.id), ["ed-12"]);
});

test("no backend configured is unavailable and nothing is asked", async () => {
  const backend = fakeBackend([]);
  const get = createPlaneOfTheDayCache({ baseUrl: () => "", fetch: backend.fetch });
  assert.deepEqual(await get("UTC", "2026-11-27"), { state: "unavailable" });
  assert.equal(backend.calls.length, 0);
});

// ===== /api/featured =====

function featuredRoute(result) {
  const asked = [];
  const handle = dispatch(routes, {
    principal: async () => {
      throw new Error("a public route never resolves a principal");
    },
    planeOfTheDay: async (zone, day) => (asked.push([zone, day]), result),
    backend: () => {
      throw new Error("not used");
    },
  });
  const call = async (query = "") => {
    const response = await handle(new Request(`http://site.test/api/featured${query}`), ["featured"]);
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  return { call, asked };
}

test("/api/featured keeps { featured, archive }, adds day, and carries only the licence credit", async () => {
  const parsed = parsePlaneOfTheDay(
    body([feature(), feature({ id: "ed-11", date: "2026-11-26", image: image({ url: null, expiresAt: null, reason: "cdn_not_configured" }) })]),
  );
  const { call, asked } = featuredRoute({ state: "ok", ...parsed });
  const res = await call("?timeZone=Europe/London");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.equal(asked[0][0], "Europe/London");
  assert.match(asked[0][1], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(res.body.day, "2026-11-27");
  assert.deepEqual(res.body.featured, {
    id: "ed-12",
    date: "2026-11-27",
    title: "Threshold",
    aircraft: "Boeing 757",
    description: "A familiar aircraft from a different angle.",
    credit: "A. Pilot",
    licenceName: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    sourceUrl: "https://example.org/photo",
    attribution: null,
    imageUrl: "https://cdn.example/med-7.jpg?token=x",
    width: 1600,
    height: 1067,
    airport: null,
    photographer: "",
    photographerLink: null,
    instagram: "",
    manufacturer: null,
    model: null,
    variant: null,
    featured: false,
  });
  assert.deepEqual(res.body.archive.map((p) => [p.id, p.imageUrl]), [["ed-11", null]], "the archive skips the feature");
  const text = JSON.stringify(res.body);
  assert.ok(!text.includes("someone") && !text.includes("Staff-typed"));
});

test("/api/featured: empty is 200; unavailable is 503; an unknown zone is 422; a zone the backend refuses reads as UTC", async () => {
  const empty = await featuredRoute({ state: "ok", day: "2026-11-27", features: [] }).call();
  assert.deepEqual([empty.status, empty.body], [200, { day: "2026-11-27", featured: null, archive: [] }]);
  assert.equal((await featuredRoute({ state: "unavailable" }).call()).status, 503);
  const { call: bad, asked: none } = featuredRoute({ state: "unavailable" });
  assert.equal((await bad("?timeZone=Not/AZone")).status, 422, "a name Intl refuses");
  assert.equal(none.length, 0, "a bad zone never reaches the backend");
  for (const zone of ["Etc/GMT+5", "+02:00", "-05", "x".repeat(65)]) {
    const { call, asked } = featuredRoute({ state: "ok", day: "2026-11-27", features: [] });
    assert.equal((await call(`?timeZone=${encodeURIComponent(zone)}`)).status, 200, zone);
    assert.equal(asked[0][0], "UTC", `${zone} reads as UTC, never sent to the backend`);
  }
});

test("the old image route is gone", async () => {
  assert.ok(!routes.some((r) => r.path.startsWith("photos")));
});

test("the Plane of the Day read forwards the visitor IP", async () => {
  const backend = fakeBackend([json(200, body())]);
  const get = cacheWith(backend, clock(), { clientIp: async () => "2001:db8::1" });
  await get("UTC", "2026-11-27");
  assert.equal(backend.calls[0].init.headers["X-Forwarded-For"], "2001:db8::1");
});

// ===== Gallery: archive, by id, search =====

const archiveBody = (features = [feature()], nextCursor = null, day = "2026-11-28") => ({ day, features, nextCursor });
const galleryWith = (backend, c = clock(), extra = {}) =>
  createPlaneOfTheDayGallery({ baseUrl: () => "https://api.example/", fetch: backend.fetch, now: c.now, ...extra });

test("archive parse: valid (old and new feature shapes), extra key, over 48, bad cursor", () => {
  const ok = parsePlaneOfTheDayArchive(archiveBody([feature(), current({ id: "ed-13" })], "abc_-9"));
  assert.equal(ok.features.length, 2);
  assert.equal(ok.nextCursor, "abc_-9");
  assert.equal(ok.features[1].airport, "EGLL");
  assert.deepEqual(parsePlaneOfTheDayArchive(archiveBody([])), { day: "2026-11-28", features: [], nextCursor: null });
  assert.equal(parsePlaneOfTheDayArchive({ ...archiveBody(), extra: 1 }), null);
  const { nextCursor, ...missing } = archiveBody();
  assert.equal(parsePlaneOfTheDayArchive(missing), null);
  const many = (n) => Array.from({ length: n }, (_, i) => feature({ id: `ed-${i + 1}` }));
  assert.equal(parsePlaneOfTheDayArchive(archiveBody(many(48))).features.length, 48);
  assert.equal(parsePlaneOfTheDayArchive(archiveBody(many(49))), null);
  for (const bad of ["has space", "a/b", "", "x".repeat(101), 7])
    assert.equal(parsePlaneOfTheDayArchive(archiveBody([], bad)), null, String(bad));
  assert.equal(parsePlaneOfTheDayArchive(archiveBody([{ ...feature(), extra: 1 }])), null);
});

test("search params: valid values kept and normalised, invalid dropped with a message, bad cursor never sent", () => {
  assert.deepEqual(buildArchiveSearch({ aircraft: "  Boeing ", photographer: "Jane", airport: " klax ", cursor: "abc-_1" }), {
    params: { aircraft: "Boeing", photographer: "Jane", airport: "KLAX", cursor: "abc-_1" },
    errors: {},
  });
  assert.deepEqual(buildArchiveSearch({}), { params: {}, errors: {} });
  const bad = buildArchiveSearch({ aircraft: "ab", photographer: "x".repeat(81), airport: "LA", cursor: "no good!" });
  assert.deepEqual(bad.params, {});
  assert.deepEqual(Object.keys(bad.errors).sort(), ["aircraft", "airport", "photographer"]);
  assert.ok(buildArchiveSearch({ aircraft: "--- ---" }).errors.aircraft, "needs 3 letters or digits");
  assert.ok(buildArchiveSearch({ aircraft: "abcdef" }).errors.aircraft, "control characters");
  assert.ok(buildArchiveSearch({ airport: "K1AX" }).errors.airport);
  assert.equal(buildArchiveSearch({ cursor: "x".repeat(101) }).params.cursor, undefined);
});

test("the archive read sends the contract's params, caches per day and query, and falls back to a stale copy", async () => {
  const c = clock();
  const backend = fakeBackend([json(200, archiveBody([feature()], "next1")), json(200, archiveBody([])), json(429, {}, { "Retry-After": "120" })]);
  const gallery = galleryWith(backend, c);
  const first = await gallery.archive("Europe/London", "2026-11-28", { aircraft: "Boeing" });
  assert.equal(first.state, "ok");
  assert.equal(first.value.nextCursor, "next1");
  const url = new URL(backend.calls[0].url);
  assert.equal(url.pathname, "/v1/public/plane-of-the-day/archive");
  assert.deepEqual([...url.searchParams], [["aircraft", "Boeing"], ["timeZone", "Europe/London"]]);
  await gallery.archive("Europe/London", "2026-11-28", { aircraft: "Boeing" });
  assert.equal(backend.calls.length, 1, "fresh copy served");
  await gallery.archive("UTC", "2026-11-28", { aircraft: "Boeing", cursor: "next1" });
  assert.equal(backend.calls.length, 2, "the cursor is part of the key");
  c.advance(POTD_FRESH_MS + 1);
  const stale = await gallery.archive("Europe/London", "2026-11-28", { aircraft: "Boeing" });
  assert.equal(stale.state, "ok", "429 keeps the last good copy");
  assert.equal(backend.calls.length, 3);
  c.advance(POTD_FRESH_MS + 1);
  await gallery.archive("Europe/London", "2026-11-28", { aircraft: "Boeing" });
  assert.equal(backend.calls.length, 3, "Retry-After (120 s) is honoured");
});

test("by id: path built, id validated before any fetch, 404 is not_found, failure with no copy is unavailable", async () => {
  const backend = fakeBackend([json(200, feature({ id: "ed-12" })), json(404, { error: "not_found" }), json(503, {})]);
  const gallery = galleryWith(backend);
  for (const bad of ["ed-0", "ed-012", "12", "../archive", "ed-1234567890123456", "ed-1?x=1", ""])
    assert.deepEqual(await gallery.byId(bad, "UTC", "2026-11-28"), { state: "not_found" }, bad);
  assert.equal(backend.calls.length, 0, "a bad id never reaches the backend");
  const ok = await gallery.byId("ed-12", "UTC", "2026-11-28");
  assert.equal(ok.state, "ok");
  assert.equal(new URL(backend.calls[0].url).pathname, "/v1/public/plane-of-the-day/ed-12");
  assert.equal(new URL(backend.calls[0].url).search, "?timeZone=UTC");
  assert.deepEqual(await gallery.byId("ed-99", "UTC", "2026-11-28"), { state: "not_found" });
  assert.deepEqual(await gallery.byId("ed-98", "UTC", "2026-11-28"), { state: "unavailable" });
});

test("the gallery cache keeps at most 500 keys, dropping the oldest", async () => {
  const backend = fakeBackend(Array.from({ length: 502 }, () => json(200, archiveBody([]))));
  const gallery = galleryWith(backend);
  for (let i = 0; i < 501; i++) await gallery.archive("UTC", "2026-11-28", { aircraft: `plane${i}` });
  await gallery.archive("UTC", "2026-11-28", { aircraft: "plane0" });
  assert.equal(backend.calls.length, 502, "the oldest key was dropped and is asked again");
  await gallery.archive("UTC", "2026-11-28", { aircraft: "plane500" });
  assert.equal(backend.calls.length, 502, "a young key is still cached");
});

test("outbound links carry nofollow noopener noreferrer ugc; instagram links come only from a valid handle", () => {
  assert.equal(EXTERNAL_REL, "nofollow noopener noreferrer ugc");
  assert.equal(instagramUrl("@jane.spotter_1"), "https://www.instagram.com/jane.spotter_1/");
  for (const bad of ["jane", "@", "@a b", "@a/../b", "@" + "x".repeat(31), ""]) assert.equal(instagramUrl(bad), null, bad);
});

test("a stale but usable copy is returned at once while one background refresh runs", async () => {
  let release;
  const backend = fakeBackend([
    json(200, body([feature({ id: "ed-12" })])),
    () => new Promise((resolve) => (release = () => resolve(json(200, body([feature({ id: "ed-13" })]))))),
  ]);
  const c = clock();
  const get = cacheWith(backend, c);
  await get("UTC", "2026-11-27");
  c.advance(POTD_FRESH_MS);
  assert.equal((await get("UTC", "2026-11-27")).features[0].id, "ed-12");
  assert.equal((await get("UTC", "2026-11-27")).features[0].id, "ed-12");
  assert.equal(backend.calls.length, 2);
  release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal((await get("UTC", "2026-11-27")).features[0].id, "ed-13");
});

test("gallery: a stale but usable copy is returned at once while one background refresh runs", async () => {
  let release;
  const backend = fakeBackend([
    json(200, feature({ title: "Old" })),
    () => new Promise((resolve) => (release = () => resolve(json(200, feature({ title: "New" }))))),
  ]);
  const c = clock();
  const gallery = createPlaneOfTheDayGallery({ baseUrl: () => "https://api.example", fetch: backend.fetch, now: c.now });
  const read = () => gallery.byId("ed-12", "UTC", "2026-11-27");
  const first = await read();
  assert.equal(first.state, "ok");
  c.advance(POTD_FRESH_MS);
  assert.deepEqual(await read(), first);
  assert.deepEqual(await read(), first);
  assert.equal(backend.calls.length, 2);
  release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.notDeepEqual(await read(), first);
});
