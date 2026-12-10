import assert from "node:assert/strict";
import { test } from "node:test";
import { entitlementsSchema, readPass } from "../lib/entitlements.ts";
import { backendClient } from "../lib/request/backend.ts";
import { Bearer } from "../lib/request/principal.ts";

const body = {
  commerceToken: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  firstClassPass: true,
  firstClassUntil: "2027-01-15T10:00:00.000Z",
  productId: "first_class_pass.monthly",
  evaluatedAt: "2026-12-08T10:00:00.000Z",
};
const json = (status, value) =>
  new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const error = (status, code) => json(status, { error: { code, message: code, requestId: "r" } });
const read = (reply, baseUrl = "http://127.0.0.1:3000") =>
  readPass(backendClient({ baseUrl, fetch: async () => reply() }, new Bearer("tok")));

test("the entitlements contract is strict", () => {
  assert.ok(entitlementsSchema.safeParse(body).success);
  assert.ok(entitlementsSchema.safeParse({ ...body, firstClassPass: false, firstClassUntil: null, productId: null }).success);
  assert.equal(entitlementsSchema.safeParse({ ...body, extra: 1 }).success, false);
  assert.equal(entitlementsSchema.safeParse({ ...body, firstClassUntil: "next week" }).success, false);
  assert.equal(entitlementsSchema.safeParse({ ...body, commerceToken: "nope" }).success, false);
  assert.ok(entitlementsSchema.safeParse({ ...body, commerceToken: null }).success); // 0.52.0: anonymous guest
});

test("the Pass state never carries the commerce token or product id", async () => {
  const state = await read(() => json(200, body));
  assert.deepEqual(state, { kind: "pass", pass: { firstClassPass: true, firstClassUntil: body.firstClassUntil } });
  const text = JSON.stringify(state);
  assert.ok(!text.includes(body.commerceToken) && !text.includes("commerceToken") && !text.includes(body.productId));
});

test("each backend answer maps to one Pass state", async () => {
  const none = { kind: "pass", pass: { firstClassPass: false, firstClassUntil: null } };
  assert.deepEqual(await read(() => error(404, "player_not_found")), none);
  for (const reply of [
    () => error(401, "unauthorized"),
    () => error(429, "rate_limited"),
    () => error(503, "service_unavailable"),
    () => json(200, { ...body, extra: 1 }),
    () => { throw new TypeError("fetch failed"); },
  ])
    assert.deepEqual(await read(reply), { kind: "unavailable" });
  assert.deepEqual(await read(() => json(200, body), ""), { kind: "not-connected" });
});
