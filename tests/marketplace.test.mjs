import test from "node:test";
import assert from "node:assert/strict";
import {
  bookshopFrameUrl,
  CLIENT_CATEGORIES,
  comingSoon,
  createMarketplaceReader,
  MARKETPLACE_FRESH_MS,
  MARKETPLACE_STALE_MS,
  paragraphs,
  safeOutbound,
} from "../lib/marketplace.ts";

const BASE = "http://api.test";
const book = {
  id: 1,
  slug: "the-little-plane",
  title: "The Little Plane",
  author: "A. Writer",
  category: { slug: "books", name: "Books" },
  subcategory: { slug: "kids", name: "Kids" },
  retailer: "bookshop",
  affiliateUrl: "https://bookshop.org/a/3052/9781452128993",
  isbn: "9781452128993",
  bookshop: { affiliateId: "3052", isbn: "9781452128993" },
  description: "One.\n\nTwo.",
  imageMediaId: null,
  featured: false,
};
const categories = {
  categories: [{ slug: "books", name: "Books", count: 1, subcategories: [{ slug: "kids", name: "Kids", count: 1 }] }],
};

/** A fake backend: routes map path+query → [status, body]; records every URL asked. */
function backend(routes) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    const [status, body] = routes[url.slice(BASE.length)] ?? [404, { error: "not_found" }];
    if (status === 0) throw new Error("network");
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, fetch };
}

test("reads categories, a page and a product from the backend's public routes", async () => {
  const api = backend({
    "/v1/public/marketplace/categories": [200, categories],
    "/v1/public/marketplace/products?category=books&subcategory=kids&page=2&pageSize=24": [
      200,
      { products: [book], page: 2, pageSize: 24, total: 25 },
    ],
    "/v1/public/marketplace/products/the-little-plane": [200, book],
  });
  const reader = createMarketplaceReader({ baseUrl: () => BASE + "/", fetch: api.fetch });
  assert.deepEqual(await reader.categories(), [
    { slug: "books", name: "Books", subcategories: [{ slug: "kids", name: "Kids", count: 1 }] },
  ]);
  const page = await reader.page("books", "kids", 2);
  assert.equal(page.total, 25);
  assert.equal(page.products[0].bookshop.isbn, "9781452128993");
  assert.equal((await reader.product("the-little-plane")).title, "The Little Plane");
  assert.equal(await reader.product("missing"), null);
});

test("no backend configured or bad input never calls out", async () => {
  const api = backend({});
  const off = createMarketplaceReader({ baseUrl: () => undefined, fetch: api.fetch });
  assert.deepEqual(await off.categories(), []);
  const on = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch });
  assert.equal(await on.product("../admin"), null);
  assert.equal((await on.page("books", "Kids?x=1", 1)).total, 0);
  assert.equal(api.calls.length, 0);
});

test("caches for 60 s and serves the last good copy when the backend fails", async () => {
  let t = 0;
  const routes = { "/v1/public/marketplace/categories": [200, categories] };
  const api = backend(routes);
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch, now: () => t });
  await reader.categories();
  await reader.categories();
  assert.equal(api.calls.length, 1);
  routes["/v1/public/marketplace/categories"] = [503, { error: "unavailable" }];
  t += MARKETPLACE_FRESH_MS;
  assert.equal((await reader.categories()).length, 1);
  routes["/v1/public/marketplace/categories"] = [0];
  t += MARKETPLACE_FRESH_MS;
  assert.equal((await reader.categories()).length, 1);
  t += MARKETPLACE_STALE_MS;
  assert.deepEqual(await reader.categories(), []);
});

test("a body that doesn't match the contract is a failure, not data", async () => {
  const api = backend({ "/v1/public/marketplace/categories": [200, { categories: [{ slug: "books" }] }] });
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch });
  assert.deepEqual(await reader.categories(), []);
});

test("the Bookshop iframe URL comes from the fixed template and digits only", () => {
  assert.equal(
    bookshopFrameUrl({ bookshop: { affiliateId: "3052", isbn: "9781452128993" } }),
    "https://bookshop.org/widgets/book/book/3052/9781452128993",
  );
  assert.equal(bookshopFrameUrl({ bookshop: { affiliateId: "3052/../x", isbn: "9781452128993" } }), null);
  assert.equal(bookshopFrameUrl({ bookshop: { affiliateId: "3052", isbn: "97814521289" } }), null);
  assert.equal(bookshopFrameUrl({ bookshop: null }), null);
});

test("descriptions become plain paragraphs and outbound links are https only", () => {
  assert.deepEqual(paragraphs("One.\n\n  Two <b>x</b>\nThree\n"), ["One.", "Two <b>x</b>", "Three"]);
  assert.equal(safeOutbound("javascript:alert(1)"), null);
  assert.equal(safeOutbound("https://bookshop.org/a/3052/9781452128993"), "https://bookshop.org/a/3052/9781452128993");
});

test("search sends q and the category filter to the backend; bad filters search everything", async () => {
  const hit = { products: [book], page: 1, pageSize: 24, total: 1 };
  const { fetch, calls } = backend({
    "/v1/public/marketplace/products?page=1&pageSize=24&q=little+plane&category=books&subcategory=kids": [200, hit],
    "/v1/public/marketplace/products?page=2&pageSize=24&category=books": [200, { ...hit, page: 2, total: 30 }],
    "/v1/public/marketplace/products?page=1&pageSize=24&q=x": [200, hit],
  });
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch });
  assert.equal((await reader.search("  little plane ", "books/kids", 1)).total, 1);
  assert.equal((await reader.search("", "books", 2)).page, 2);
  assert.equal((await reader.search("x", "Books?a=1", 1)).total, 1);
  assert.equal((await reader.search("x", "books/kids/extra", 1)).total, 1);
  assert.equal(calls.length, 3);
});

test("empty or over-long search text without a category never calls the backend", async () => {
  const { fetch, calls } = backend({});
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch });
  assert.equal((await reader.search("   ", "", 1)).total, 0);
  assert.equal((await reader.search("x".repeat(101), "books", 1)).total, 0);
  assert.equal(calls.length, 0);
});

test("past 500 URLs only the oldest is dropped; the other 500 keep their fallback copies", async () => {
  let t = 0;
  let down = false;
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    if (down) return new Response("{}", { status: 429 });
    return new Response(JSON.stringify({ ...book, slug: url.split("/").pop() }), { status: 200 });
  };
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch, now: () => t });
  for (let i = 0; i <= 500; i++) await reader.product(`book-${i}`);
  t += MARKETPLACE_FRESH_MS;
  down = true;
  assert.equal(await reader.product("book-0"), null);
  for (let i = 1; i <= 500; i++) assert.equal((await reader.product(`book-${i}`))?.slug, `book-${i}`);
});

test("public reads forward the visitor IP from X-Real-IP, never the visitor's own X-Forwarded-For", async () => {
  const { visitorIp } = await import("../lib/visitor-ip.ts");
  const request = new Headers({ "X-Real-IP": "203.0.113.7", "X-Forwarded-For": "1.2.3.4" });
  assert.equal(visitorIp(request), "203.0.113.7");
  assert.equal(visitorIp(new Headers({ "X-Forwarded-For": "1.2.3.4" })), undefined);
  assert.equal(visitorIp(new Headers({ "X-Real-IP": "evil, 1.2.3.4" })), undefined);

  const seen = [];
  const fetch = async (_url, init) => {
    seen.push(init.headers);
    return new Response(JSON.stringify(categories), { status: 200 });
  };
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch, clientIp: async () => visitorIp(request) });
  await reader.categories();
  assert.equal(seen[0]["X-Forwarded-For"], "203.0.113.7");
  const anonymous = createMarketplaceReader({ baseUrl: () => BASE, fetch });
  await anonymous.categories();
  assert.equal(seen[1]["X-Forwarded-For"], undefined);
});

const HOUR = 60 * 60 * 1000;
const photoRef = (mediaId, expiresAt, url = `https://cdn.test/${mediaId}.jpg?sig=x`) => ({
  mediaId,
  version: 1,
  sha256: "a".repeat(64),
  url,
  expiresAt,
  reason: null,
  contentType: "image/jpeg",
  width: 800,
  height: 600,
  licence: { credit: "J. Spotter", licenceName: null, licenceUrl: null, sourceUrl: null, attributionText: null, creditRequired: true },
});

test("an imageMediaId override is resolved through the public media read, cached until an hour before expiry", async () => {
  let t = 0;
  const withPhoto = { ...book, imageMediaId: "med-7" };
  const other = { ...book, slug: "plain", imageMediaId: "med-8" };
  const routes = {
    "/v1/public/marketplace/products/the-little-plane": [200, withPhoto],
    "/v1/public/marketplace/products?category=books&subcategory=kids&page=1&pageSize=24": [
      200,
      { products: [withPhoto, other, book], page: 1, pageSize: 24, total: 3 },
    ],
    // med-8 is not published any more: absent from the answer.
    "/v1/public/media?ids=med-7": [200, { images: [photoRef("med-7", new Date(3 * HOUR).toISOString())] }],
    "/v1/public/media?ids=med-8": [200, { images: [] }],
  };
  const api = backend(routes);
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch, now: () => t });
  const product = await reader.product("the-little-plane");
  assert.deepEqual(product.image, { url: "https://cdn.test/med-7.jpg?sig=x", width: 800, height: 600, credit: "J. Spotter" });
  const page = await reader.page("books", "kids", 1);
  assert.deepEqual(page.products.map((p) => p.image?.url ?? null), ["https://cdn.test/med-7.jpg?sig=x", null, null]);
  assert.deepEqual(api.calls.filter((u) => u.includes("/media")), [`${BASE}/v1/public/media?ids=med-7`, `${BASE}/v1/public/media?ids=med-8`]);

  // The backend fails: the cached ref is served until it expires, then the product falls back to Bookshop.
  routes["/v1/public/media?ids=med-7"] = [429, { error: "rate_limited" }];
  t = 2.5 * HOUR;
  assert.equal((await reader.product("the-little-plane")).image.width, 800);
  t = 3 * HOUR;
  assert.equal((await reader.product("the-little-plane")).image, null);
});

test("a failed photo lookup is not repeated on every view: it waits the fresh window", async () => {
  let t = 0;
  const withPhoto = { ...book, imageMediaId: "med-7" };
  const routes = {
    "/v1/public/marketplace/products/the-little-plane": [200, withPhoto],
    "/v1/public/media?ids=med-7": [503, { error: "down" }],
  };
  const api = backend(routes);
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch, now: () => t });
  const media = () => api.calls.filter((u) => u.includes("/media")).length;
  assert.equal((await reader.product("the-little-plane")).image, null);
  await Promise.all([reader.product("the-little-plane"), reader.product("the-little-plane")]);
  assert.equal(media(), 1);
  // After the window it asks again, and a good answer is shown.
  routes["/v1/public/media?ids=med-7"] = [200, { images: [photoRef("med-7", new Date(3 * HOUR).toISOString())] }];
  t = MARKETPLACE_FRESH_MS;
  assert.equal((await reader.product("the-little-plane")).image.width, 800);
  assert.equal(media(), 2);
});

test("a malformed imageMediaId or an unsigned ref (no CDN) shows the Bookshop widget", async () => {
  const api = backend({
    "/v1/public/marketplace/products/the-little-plane": [200, { ...book, imageMediaId: "med-07" }],
    "/v1/public/marketplace/products/unsigned": [200, { ...book, slug: "unsigned", imageMediaId: "med-9" }],
    "/v1/public/media?ids=med-9": [200, { images: [{ ...photoRef("med-9", null, null), reason: "cdn_not_configured" }] }],
  });
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch });
  const bad = await reader.product("the-little-plane");
  assert.equal(bad.imageMediaId, null);
  assert.equal(bad.image, null);
  assert.equal((await reader.product("unsigned")).image, null);
  assert.equal(api.calls.filter((u) => u.includes("/media")).length, 1);
});

test("staff content (ruling M7): a new category, a rename under the same slug and a hand-made product read as normal", async () => {
  // "Books" renamed by staff (slug kept), "Kids" renamed too, and a staff-made "Spotter Gear" / "Binoculars" with one product.
  const renamed = { slug: "books", name: "Aviation Books" };
  const kids = { slug: "kids", name: "Young Flyers" };
  const staffBook = {
    ...book,
    id: 2,
    slug: "spotting-guide-9780306406157",
    title: "Spotting Guide",
    category: { slug: "spotter-gear", name: "Spotter Gear" },
    subcategory: { slug: "binoculars", name: "Binoculars" },
    affiliateUrl: "https://bookshop.org/a/3052/9780306406157",
    isbn: "9780306406157",
    bookshop: { affiliateId: "3052", isbn: "9780306406157" },
  };
  const api = backend({
    "/v1/public/marketplace/categories": [
      200,
      {
        categories: [
          { ...renamed, count: 1, subcategories: [{ ...kids, count: 1 }] },
          { slug: "spotter-gear", name: "Spotter Gear", count: 1, subcategories: [{ slug: "binoculars", name: "Binoculars", count: 1 }] },
        ],
      },
    ],
    "/v1/public/marketplace/products?category=books&subcategory=kids&page=1&pageSize=24": [
      200,
      { products: [{ ...book, category: renamed, subcategory: kids }], page: 1, pageSize: 24, total: 1 },
    ],
    "/v1/public/marketplace/products?category=spotter-gear&subcategory=binoculars&page=1&pageSize=24": [
      200,
      { products: [staffBook], page: 1, pageSize: 24, total: 1 },
    ],
    "/v1/public/marketplace/products/spotting-guide-9780306406157": [200, staffBook],
  });
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch: api.fetch });

  const live = await reader.categories();
  assert.deepEqual(
    live.map((c) => [c.slug, c.name, c.subcategories.map((s) => `${s.slug}:${s.name}`)]),
    [
      ["books", "Aviation Books", ["kids:Young Flyers"]],
      ["spotter-gear", "Spotter Gear", ["binoculars:Binoculars"]],
    ],
  );
  // The old link /marketplace/books/kids still reads, and its products carry the new names (crumbs and titles use them).
  const old = await reader.page("books", "kids", 1);
  assert.deepEqual([old.products[0].category, old.products[0].subcategory], [renamed, kids]);
  // A renamed client category (matched by slug) and a new one are both live, not "coming soon".
  const soon = comingSoon(live);
  assert.ok(!soon.includes("Books") && !soon.includes("Spotter Gear"));
  assert.equal(soon.length, CLIENT_CATEGORIES.length - 2);
  assert.ok(comingSoon([{ slug: "posters-prints", name: "Wall Art" }]).every((n) => n !== "Posters & Prints"));
  assert.ok(comingSoon([{ slug: "aviation-decor", name: "Decor" }]).every((n) => n !== "Aviation Décor"));

  // A staff product is a Bookshop product like an imported one: same parse, the iframe from its ISBN.
  const listed = (await reader.page("spotter-gear", "binoculars", 1)).products[0];
  const item = await reader.product("spotting-guide-9780306406157");
  assert.deepEqual(item, listed);
  assert.equal(bookshopFrameUrl(item), "https://bookshop.org/widgets/book/book/3052/9780306406157");
  assert.equal(safeOutbound(item.affiliateUrl), "https://bookshop.org/a/3052/9780306406157");
});

test("a stale but usable copy is returned at once while one background refresh runs", async () => {
  let t = 0;
  let release;
  let calls = 0;
  const later = { categories: [{ ...categories.categories[0], name: "Books 2" }] };
  const fetch = async () => {
    calls++;
    if (calls === 1) return new Response(JSON.stringify(categories), { status: 200 });
    await new Promise((resolve) => (release = resolve));
    return new Response(JSON.stringify(later), { status: 200 });
  };
  const reader = createMarketplaceReader({ baseUrl: () => BASE, fetch, now: () => t });
  assert.equal((await reader.categories())[0].name, "Books");
  t += MARKETPLACE_FRESH_MS;
  assert.equal((await reader.categories())[0].name, "Books"); // returns while the fetch is pending
  assert.equal((await reader.categories())[0].name, "Books");
  assert.equal(calls, 2); // one refresh, not two
  release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal((await reader.categories())[0].name, "Books 2");
});
