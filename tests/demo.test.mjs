import assert from "node:assert/strict";
import { test } from "node:test";
import { matchesDemoPrincipal } from "../lib/demo-policy.ts";

test("only the exact configured namespaced demo UID removes live capabilities", () => {
  assert.equal(matchesDemoPrincipal("firebase:project:demo", "project", "demo"), true);
  for (const user of ["firebase:other:demo", "firebase:project:staff", "demo", undefined])
    assert.equal(matchesDemoPrincipal(user, "project", "demo"), false);
  assert.equal(matchesDemoPrincipal("firebase:project:demo", "project", undefined), false);
});
