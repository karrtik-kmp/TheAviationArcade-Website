import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isIndexableHost, requestHost, robotsText, sitemapPaths, sitemapXml } from "../lib/seo.ts";

test("the apex host is allowed and points at the sitemap", () => {
  const text = robotsText("playairplanegames.com");
  assert.match(text, /^Allow: \/$/m);
  assert.doesNotMatch(text, /Disallow: \//);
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

test("the information slugs match app/[page]", () => {
  const src = readFileSync(new URL("../app/[page]/page.tsx", import.meta.url), "utf8");
  for (const p of sitemapPaths().filter((p) => ["/get-the-app", "/about", "/how-to-play"].includes(p)))
    assert.ok(src.includes(`${/^\/[a-z]+$/.test(p) ? p.slice(1) : `"${p.slice(1)}"`}: {`), p);
});
