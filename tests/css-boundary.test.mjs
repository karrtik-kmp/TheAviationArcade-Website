import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Layout boundary (AGENTS.md): the shared form classes get their layout from components/layout/primitives.tsx.
// Plain CSS may only skin them. The legacy layout lives in `@layer components` in globals.css, so utilities win.
const SHARED = ["field", "form-grid", "actions"];
const LAYOUT = /^(display|grid(-[a-z-]+)?|gap|row-gap|column-gap|flex(-[a-z]+)?|align-items|justify-content|margin(-[a-z-]+)?|order)$/;
// Page overrides that predate the primitives, for forms still on the legacy classes. This list only shrinks.
const KNOWN = new Set([
  "app/globals.css .hero-copy .actions",
  "app/globals.css .detail-copy .actions",
  "components/account.css .auth-form .field",
  "components/brand-refresh.css .coming-soon .actions",
  "components/community-sign-in.css .community-auth-card .auth-form .field",
  'components/contribute.css .contribute-root > section[aria-labelledby="mine-title"] > .actions',
  "components/contribute.css .contribute-root .submission-item__body > .actions",
  "components/contribute.css .contribute-root .photographer-access .actions",
]);

function withoutLayers(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (let at = css.indexOf("@layer"); at !== -1; at = css.indexOf("@layer")) {
    let depth = 0;
    let end = css.indexOf("{", at);
    do {
      if (css[end] === "{") depth++;
      else if (css[end] === "}") depth--;
      end++;
    } while (depth > 0 && end < css.length);
    css = css.slice(0, at) + css.slice(end);
  }
  return css;
}

/** Unlayered rules whose subject is a shared class and that set a layout property. */
function layoutOverrides(file, css) {
  const found = [];
  for (const [, selectors, body] of withoutLayers(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const props = body.split(";").map((d) => d.split(":")[0].trim()).filter((p) => LAYOUT.test(p));
    if (!props.length) continue;
    for (const selector of selectors.split(",").map((s) => s.trim().replace(/\s+/g, " "))) {
      if (SHARED.some((c) => new RegExp(`\\.${c}(?![\\w-])[^\\s>+~]*$`).test(selector))) found.push(`${file} ${selector}`);
    }
  }
  return found;
}

test("the layer stripper keeps unlayered rules and drops layered ones", () => {
  const css = "@layer components { .field { gap: 7px } @media (x) { .field { display: grid } } }\n.a .field { gap: 2px }\n.field { color: red }";
  assert.deepEqual(layoutOverrides("x.css", css), ["x.css .a .field"]);
});

test("no new plain-CSS layout on the shared form classes", () => {
  const files = ["app/globals.css", ...readdirSync("components").filter((f) => f.endsWith(".css")).map((f) => `components/${f}`)];
  const found = files.flatMap((f) => layoutOverrides(f, readFileSync(f, "utf8")));
  assert.deepEqual(found.filter((f) => !KNOWN.has(f)), [], "use the primitives in components/layout/primitives.tsx");
  assert.deepEqual([...KNOWN].filter((k) => !found.includes(k)), [], "an override is gone: remove it from KNOWN");
});
