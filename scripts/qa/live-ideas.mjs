// node --test scripts/qa/live-ideas.mjs
// Real account/session SQL; the host and request-bound cookie store are fakes.
// The main Send integration lives in main-chat.mjs. No real key or network.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { after, beforeEach, test } from "node:test";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../../drizzle/0001_demo_accounts.sql", import.meta.url), "utf8"));
const hash = value => createHash("sha256").update(value).digest("hex");
const token = "a".repeat(64), secondToken = "b".repeat(64), expired = "c".repeat(64);
const fakeKey = "offline-fixture-only", cookies = new Map();
for (const [key, id, ttl] of [[token, "first", 60000], [secondToken, "second", 60000], [expired, "expired", -1000]]) {
  db.prepare("INSERT INTO demo_accounts VALUES (?, ?, '-', '-')").run(id, "fixture-" + id);
  db.prepare("INSERT INTO demo_sessions VALUES (?, ?, ?)").run(hash(key), id, Date.now() + ttl);
}

let queries = 0, calls = 0;
globalThis.plannerQA = {
  owner: "d".repeat(64),
  cookies,
  DB: {
    prepare(sql) {
      ++queries;
      const statement = db.prepare(sql);
      return { bind: (...args) => ({
        first: () => statement.get(...args) ?? null,
      }) };
    },
  },
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { ++calls; throw Error("Unexpected network call."); };
register("./planner-loader.mjs", import.meta.url);
const { env } = await import("cloudflare:workers");
const { SESSION_COOKIE } = await import("@/lib/server/demo-auth");
const { liveChatOwner } = await import("@/lib/server/live-chat-owner");
const { GET, POST } = await import("@/app/api/ai/live-ideas/route");
const origin = "https://mauji.test";

function request(source = origin, method = "POST") {
  const headers = new Headers({ "oai-authenticated-user-id": "spoofed", host: "mauji.test" });
  if (source) headers.set("origin", source);
  return new Request(origin + "/api/ai/chat", { method, headers });
}

beforeEach(() => {
  calls = queries = 0;
  cookies.set(SESSION_COOKIE, { value: token });
  env["openrouter-api-key"] = "  " + fakeKey + "  ";
  env.OPENROUTER_API_KEY = undefined;
});
after(() => { db.close(); globalThis.fetch = originalFetch; });

test("compatibility GET exposes only a private, noncacheable configuration flag", async () => {
  for (const [primary, fallback, enabled] of [[fakeKey, undefined, true], [" ", fakeKey, true], [undefined, "", false]]) {
    env["openrouter-api-key"] = primary;
    env.OPENROUTER_API_KEY = fallback;
    const res = await GET();
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await res.json(), { enabled });
  }
  assert.equal(calls, 0);
  assert.equal(queries, 0);
});

test("retired POST never starts a second model or spends a slot, even with a valid session", async () => {
  const req = new Request(origin + "/api/ai/live-ideas", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ destination: "Goa", topic: "packing" }),
  });
  const res = await POST(req);
  assert.equal(res.status, 410);
  assert.match(res.headers.get("cache-control"), /no-store/);
  const body = await res.json();
  assert.ok(body.error);
  assert.equal(body.text, undefined);
  assert.ok(!JSON.stringify(body).includes(fakeKey));
  assert.equal(calls, 0);
  assert.equal(queries, 0);
});

test("live Send requires an exact Origin and uncancelled POST before session lookup", async () => {
  for (const source of [null, "null", "https://elsewhere.test", "http://mauji.test", origin + ":8443"]) {
    assert.equal(await liveChatOwner(request(source)), null);
  }
  assert.equal(await liveChatOwner(request(origin, "GET")), null);
  assert.equal(await liveChatOwner(new Request(request(), { signal: AbortSignal.abort() })), null);
  assert.equal(queries, 0);
});

test("host identity, an invalid cookie or an expired session never grant metered access", async () => {
  cookies.clear();
  assert.equal(await liveChatOwner(request()), null);
  for (const stale of ["", "invalid", "e".repeat(64), expired]) {
    cookies.set(SESSION_COOKIE, { value: stale });
    assert.equal(await liveChatOwner(request()), null);
  }
  assert.equal(queries, 2);
});

test("identity is recalculated per Send and follows account switches in the original quota domain", async () => {
  assert.equal(await liveChatOwner(request()), hash("demo:first"));
  cookies.set(SESSION_COOKIE, { value: secondToken });
  assert.equal(await liveChatOwner(request()), hash("demo:second"));
  db.exec("BEGIN; DELETE FROM demo_sessions");
  try { assert.equal(await liveChatOwner(request()), null); }
  finally { db.exec("ROLLBACK"); }
});

test("database failure never produces an owner or a header-based backup identity", async () => {
  db.exec("BEGIN; DROP TABLE demo_sessions");
  try { await assert.rejects(liveChatOwner(request())); }
  finally { db.exec("ROLLBACK"); }
  assert.equal(calls, 0);
});
