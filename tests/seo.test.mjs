import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { excerpt, isIndexableHost, pageMetadata, requestHost, robotsText, sitemapPaths, sitemapXml, SITE_NAME } from "../lib/seo.ts";

test("the apex host is allowed and points at the sitemap", () => {
  const text = robotsText("playairplanegames.com");
  assert.match(text, /^Allow: \/$/m);
  assert.doesNotMatch(text, /^Disallow: \/$/m);
  assert.match(text, /^Disallow: \/api\/$/m);
  assert.match(text, /^Sitemap: https:\/\/playairplanegames\.com\/sitemap\.xml$/m);
});

test("dev, www, localhost, unknown and missing hosts disallow everything", () => {
  for (const host of ["dev.playairplanegames.com", "www.playairplanegames.com", "localhost", "127.0.0.1", "example.com", ""]) {
    assert.equal(isIndexableHost(host), false, host);
    assert.equal(robotsText(host), "User-agent: *\nDisallow: /\n", host);
  }
});

test("requestHost reads Host only (never the visitor-sent X-Forwarded-Host) and drops the port", () => {
  assert.equal(requestHost(new Headers({ host: "127.0.0.1:5173" })), "127.0.0.1");
  assert.equal(requestHost(new Headers({ host: "Dev.PlayAirplaneGames.com", "x-forwarded-host": "playairplanegames.com" })), "dev.playairplanegames.com");
  assert.equal(requestHost(new Headers()), "");
});

test("the sitemap lists public pages on the apex and leaves private ones out", () => {
  const xml = sitemapXml();
  for (const p of ["/games", "/faq", "/plane-of-the-day", "/privacy", "/about"])
    assert.ok(xml.includes(`<loc>https://playairplanegames.com${p}</loc>`), p);
  assert.ok(xml.includes("<loc>https://playairplanegames.com/</loc>"));
  assert.doesNotMatch(xml, /\/(account|sign-in|sign-out|play|api|search)\b/);
});

test("pageMetadata sets the page's own Open Graph and Twitter title and description, keeping siteName and the share image", () => {
  const m = pageMetadata({ title: "FAQ", description: "Own copy." });
  assert.equal(m.alternates, undefined);
  assert.equal(m.openGraph.url, undefined);
  assert.equal(m.title, "FAQ");
  assert.equal(m.description, "Own copy.");
  assert.equal(m.openGraph.title, "FAQ");
  assert.equal(m.openGraph.description, "Own copy.");
  assert.equal(m.openGraph.siteName, SITE_NAME);
  assert.deepEqual(m.openGraph.images, [{ url: "/media/hero.jpg" }]);
  assert.equal(m.twitter.card, "summary_large_image");
  assert.equal(m.twitter.title, "FAQ");
  assert.equal(m.twitter.description, "Own copy.");
  assert.deepEqual(m.twitter.images, ["/media/hero.jpg"]);
});

test("excerpt keeps short text and cuts long text at a word boundary", () => {
  assert.equal(excerpt("  Short   text\n here. "), "Short text here.");
  const long = "word ".repeat(60).trim();
  const cut = excerpt(long);
  assert.ok(cut.endsWith("…"));
  assert.ok(cut.length <= 161, String(cut.length));
  assert.match(cut, /^(word )*word…$/);
});

test("the information slugs match app/[page]", () => {
  const src = readFileSync(new URL("../app/[page]/page.tsx", import.meta.url), "utf8");
  for (const p of sitemapPaths().filter((p) => ["/get-the-app", "/about", "/how-to-play"].includes(p)))
    assert.ok(src.includes(`${/^\/[a-z]+$/.test(p) ? p.slice(1) : `"${p.slice(1)}"`}: {`), p);
});

test("pageMetadata with a path sets the canonical URL and og:url to that path", () => {
  const m = pageMetadata({ title: "FAQ", description: "Own copy.", path: "/faq" });
  assert.deepEqual(m.alternates, { canonical: "/faq" });
  assert.equal(m.openGraph.url, "/faq");
});

test("private pages are never indexed", () => {
  for (const f of ["account/page.tsx", "sign-in/page.tsx", "sign-out/page.tsx", "play/(area)/page.tsx"])
    assert.match(readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8"), /robots: \{ index: false, follow: false \}/, f);
});
