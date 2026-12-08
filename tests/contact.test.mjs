import test from "node:test";
import assert from "node:assert/strict";
import { retryMinutes, sendContact, validateContact } from "../lib/contact.ts";

const good = { name: "Ann", email: "ann@example.com", subject: "Hi", category: "support", message: "Hello there, friend." };

test("validator accepts a good message and trims", () => {
  const { values, errors } = validateContact({ ...good, name: "  Ann ", message: "  Hello there, friend.  " });
  assert.deepEqual(errors, {});
  assert.equal(values.name, "Ann");
  assert.equal(values.message, "Hello there, friend.");
});

test("lengths count code points", () => {
  assert.deepEqual(validateContact({ ...good, name: "😀".repeat(100) }).errors, {});
  assert.ok(validateContact({ ...good, name: "😀".repeat(101) }).errors.name);
  assert.deepEqual(validateContact({ ...good, message: "😀".repeat(10) }).errors, {});
  assert.ok(validateContact({ ...good, message: "😀".repeat(9) }).errors.message);
  assert.ok(validateContact({ ...good, message: "x".repeat(3001) }).errors.message);
  assert.ok(validateContact({ ...good, subject: "x".repeat(151) }).errors.subject);
  assert.ok(validateContact({ ...good, name: "   " }).errors.name);
});

test("name and subject are single line, message may break lines", () => {
  assert.ok(validateContact({ ...good, name: "A\nB" }).errors.name);
  assert.ok(validateContact({ ...good, subject: "A\rB" }).errors.subject);
  assert.deepEqual(validateContact({ ...good, message: "line one\n\tline two" }).errors, {});
});

test("category enum and plain ASCII email", () => {
  assert.ok(validateContact({ ...good, category: "sales" }).errors.category);
  assert.ok(validateContact({ ...good, category: undefined }).errors.category);
  assert.ok(validateContact({ ...good, email: "no-at" }).errors.email);
  assert.ok(validateContact({ ...good, email: "a b@x.com" }).errors.email);
  assert.ok(validateContact({ ...good, email: "é@x.com" }).errors.email);
});

test("extra keys never reach the body", async () => {
  const { values } = validateContact({ ...good, admin: "yes" });
  assert.deepEqual(Object.keys(values).sort(), ["category", "email", "message", "name", "subject", "website"]);
});

const reply = (status, body, headers) => async () => new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
const send = (fetch) => sendContact({ ...validateContact(good).values }, { baseUrl: "https://api.example/", ip: "203.0.113.9", fetch });

test("backend call: URL, method, exact body, forwarded IP, no Authorization", async () => {
  let seen;
  await send(async (url, init) => ((seen = { url, init }), new Response('{"status":"sent"}', { status: 201 })));
  assert.equal(seen.url, "https://api.example/v1/public/contact");
  assert.equal(seen.init.method, "POST");
  assert.deepEqual(JSON.parse(seen.init.body), { ...good, website: "" });
  assert.equal(seen.init.headers["X-Forwarded-For"], "203.0.113.9");
  assert.equal(seen.init.headers["Content-Type"], "application/json");
  assert.ok(!Object.keys(seen.init.headers).some((h) => h.toLowerCase() === "authorization"));
});

test("a filled honeypot is still sent to the backend as given", async () => {
  let body;
  await sendContact(validateContact({ ...good, website: "spam" }).values, {
    baseUrl: "https://api.example",
    fetch: async (_u, init) => ((body = JSON.parse(init.body)), new Response('{"status":"queued"}', { status: 202 })),
  });
  assert.equal(body.website, "spam");
});

test("201 and 202 are both sent", async () => {
  assert.deepEqual(await send(reply(201, { status: "sent" })), { kind: "sent" });
  assert.deepEqual(await send(reply(202, { status: "queued" })), { kind: "sent" });
});

test("422 maps field names; unknown names become general", async () => {
  assert.deepEqual(await send(reply(422, { error: "contact_invalid", fields: ["email", "message"] })), {
    kind: "invalid",
    fields: ["email", "message"],
    general: false,
  });
  const unknown = await send(reply(422, { error: "contact_invalid", fields: ["body", "name"] }));
  assert.deepEqual(unknown.fields, ["name"]);
  assert.equal(unknown.general, true);
  assert.equal((await send(reply(422, "nope"))).general, true);
});

test("429 with and without Retry-After", async () => {
  assert.deepEqual(await send(reply(429, { error: "rate_limited" }, { "Retry-After": "61" })), { kind: "rate", minutes: 2 });
  assert.deepEqual(await send(reply(429, { error: "rate_limited" })), { kind: "rate", minutes: undefined });
  assert.equal(retryMinutes("1"), 1);
  assert.equal(retryMinutes("abc"), undefined);
});

test("400, 413, 5xx and network failures are generic", async () => {
  for (const s of [400, 413, 500, 503]) assert.deepEqual(await send(reply(s, { error: "x" })), { kind: "failed" }, String(s));
  assert.deepEqual(await send(async () => Promise.reject(new Error("boom"))), { kind: "failed" });
});
