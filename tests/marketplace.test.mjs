import test from "node:test";
import assert from "node:assert/strict";
import {
  bookshopFrameUrl,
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
