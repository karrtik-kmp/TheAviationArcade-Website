import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bookshopFrameUrl, categoriesOf, pageOf, PAGE_SIZE, paragraphs, safeOutbound } from "../lib/marketplace.ts";

const raw = readFileSync(new URL("../data/marketplace-fixture.json", import.meta.url), "utf8");
const { products } = JSON.parse(raw);

test("the fixture is Josh's 56 Bookshop books and carries none of the sheet's script markup (M2)", () => {
  assert.equal(products.length, 56);
  assert.doesNotMatch(raw, /<script|widgets\.js/);
  for (const p of products) {
    assert.match(p.affiliateUrl, /^https:\/\/bookshop\.org\/a\/3052\/\d{13}$/);
    assert.equal(p.affiliateUrl.endsWith(p.isbn), true);
  }
});

test("categories and counts come from the products", () => {
  const [books, ...rest] = categoriesOf(products);
  assert.equal(rest.length, 0);
  assert.equal(books.name, "Books");
  const counts = Object.fromEntries(books.subcategories.map((s) => [s.slug, s.count]));
  assert.deepEqual(counts, { "coloring-books": 5, kids: 48, "middle-grade": 2, "sticker-book": 1 });
});

test("a subcategory is paged, featured first then by title", () => {
  const first = pageOf(products, "books", "kids", 1);
  const last = pageOf(products, "books", "kids", 2);
  assert.equal(first.total, 48);
  assert.equal(first.products.length, PAGE_SIZE);
  assert.equal(last.products.length, 48 - PAGE_SIZE);
  const titles = first.products.map((p) => p.title);
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b)));
  assert.equal(pageOf(products, "books", "kids", 0).page, 1);
  const featured = { ...products.find((p) => p.subcategory.slug === "kids"), featured: true, title: "Zzz" };
  assert.equal(pageOf([...products, featured], "books", "kids", 1).products[0].title, "Zzz");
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
