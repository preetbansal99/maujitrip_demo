// Run in its own process with Node 22.13+: node scripts/qa/main-chat.mjs
// Real planner transport → real chat handler → actual SQLite migrations and auth
// → intercepted provider. A passing run is NOT proof of a live OpenRouter reply.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { after, beforeEach, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const db = new DatabaseSync(":memory:");
const dir = new URL("../../drizzle/", import.meta.url);
for (const { tag } of JSON.parse(readFileSync(new URL("meta/_journal.json", dir), "utf8")).entries) {
  db.exec(readFileSync(new URL(tag + ".sql", dir), "utf8"));
}
const token = "a".repeat(64), expired = "b".repeat(64), key = "test-key-not-a-secret";
const cookies = new Map();
const digest = s => createHash("sha256").update(s).digest("hex");
db.exec("INSERT INTO demo_accounts VALUES ('qa-owner', 'qa-profile', '-', '-')");
for (const [id, until] of [[token, Date.now() + 3_600_000], [expired, Date.now() - 1000]]) {
  db.prepare("INSERT INTO demo_sessions VALUES (?, 'qa-owner', ?)").run(digest(id), until);
}
globalThis.plannerQA = {
  owner: "f".repeat(64), cookies,
  DB: {
    prepare(sql) {
      const q = db.prepare(sql);
      return { bind: (...args) => ({
        first: () => q.get(...args) ?? null,
        all: () => ({ success: true, results: q.all(...args) }),
        run: () => ({ success: true, meta: q.run(...args) }),
      }) };
    },
  },
};

const calls = [], sends = [], origin = "https://planner.test";
const endpoint = origin + "/api/ai/chat";
const tip = "Pack a light layer and walking shoes.";
const ask = "What should I pack for Delhi?";
const advice = content => Response.json({ choices: [{ message: { role: "assistant", content }, finish_reason: "stop" }] });
const forbidden = [token, expired, key, "qa-profile", "qa-owner", "fixture-private-error"];
let upstream;
globalThis.fetch = async (url, init) => {
  if (url === "/api/ai/chat") {
    sends.push(JSON.parse(init.body));
    const headers = new Headers(init.headers);
    // Browser-supplied origin; code under test is the real requestReply call.
    headers.set("origin", origin);
    return POST(new Request(endpoint, { ...init, headers }));
  }
  calls.push({ url, init });
  return upstream();
};
register("./planner-loader.mjs", import.meta.url);
const { env } = await import("cloudflare:workers");
const { SESSION_COOKIE } = await import("@/lib/server/demo-auth");
const { POST } = await import("@/app/api/ai/chat/route");
const { eligibleSnapshot } = await import("@/lib/ai/chat-evidence");
const { default: Planner } = await import("@/app/planner/page");
const { PlannerConversation } = await import("@/app/planner/PlannerConversation");
const { requestReply, readNotebook, freshSession, chatStorageKeys, CHAT_KEY, ACTIVE_KEY } = await import("@/app/planner/chat-store");
const slots = () => db.prepare("SELECT count(*) AS n FROM live_ideas_quota").get().n;
beforeEach(() => {
  calls.length = sends.length = 0;
  db.exec("DELETE FROM live_ideas_quota");
  cookies.set(SESSION_COOKIE, { value: token });
  env["openrouter-api-key"] = key;
  upstream = () => advice(tip);
});
after(() => db.close());

function noEgress() {
  assert.equal(calls.length, 0, "Unexpected external request");
  assert.equal(slots(), 0, "Unexpected quota debit");
}
const user = content => ({ role: "user", content });
const body = (text = ask, extra = {}) => ({ messages: [user(text)], liveAi: true, requestId: randomUUID(), ...extra });
const req = (payload, extra = {}) => new Request(endpoint, {
  method: "POST", headers: { "content-type": "application/json", origin, ...extra }, body: JSON.stringify(payload),
});
async function read(request, status = 200) {
  const res = await POST(request);
  assert.equal(res.status, status);
  assert.match(res.headers.get("cache-control") ?? "", /private, no-store/);
  const out = await res.json();
  for (const word of forbidden) assert.ok(!JSON.stringify(out).includes(word), "Private fixture leaked");
  if (status === 200) {
    assert.equal(out.ok, true);
    assert.ok(out.reply?.trim());
    assert.equal(out.source, out.liveAi?.status === "live" ? "openrouter-free" : "demo-rules");
  }
  return out;
}

async function send(session, content) {
  const message = { ...user(content), id: randomUUID(), before: session.plannerState };
  const writes = sends.length;
  const next = await requestReply({ ...session, messages: [...session.messages, message] },
    new AbortController().signal, { liveAi: true });
  assert.equal(sends.length, writes + 1, "One POST per explicit Send");
  const reply = next.messages.at(-1);
  assert.equal(reply.role, "assistant");
  assert.ok(reply.content.trim());
  Object.assign(session, next);
  return reply;
}

// Restore through the page's own notebook reader, never a reconstructed copy.
function restore(session) {
  const storage = new Map([[CHAT_KEY, JSON.stringify([session])], [ACTIVE_KEY, session.id]]);
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: k => storage.get(k) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage };
  try {
    const before = [sends.length, calls.length];
    const recovered = readNotebook().sessions[0];
    const html = renderToStaticMarkup(createElement(PlannerConversation));
    assert.deepEqual([sends.length, calls.length], before, "Restore or render triggered a request");
    return { recovered, html };
  } finally {
    delete globalThis.window;
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete globalThis.localStorage;
  }
}

test("C01: hello → delhi → restore → as destination → packing stays in Delhi using ordinary Send", async () => {
  const initial = freshSession();
  const hello = await send(initial, "hello");
  const delhi = await send(initial, "delhi");
  assert.notEqual(delhi.content, hello.content);
  assert.match(delhi.content, /Delhi/i);
  assert.equal(delhi.plan, undefined);
  const { recovered } = restore(initial);
  const confirmed = await send(recovered, "as destination");
  assert.match(confirmed.content, /Delhi/i);
  assert.doesNotMatch(confirmed.content, /where would you like to go/i);
  noEgress();
  const result = await send(recovered, "what should I pack?");
  assert.equal(sends.at(-1).liveAi, true);
  assert.equal(result.liveAi?.status, "live");
  assert.equal(result.liveAi.text, tip);
  assert.equal(calls.length, 1);
  assert.equal(slots(), 1);
  const outbound = JSON.parse(calls[0].init.body);
  const query = JSON.parse(outbound.messages.find(m => m.role === "user").content);
  assert.equal(query.destination, "Delhi");
  assert.match(query.topic, /pack/i);
  const { html } = restore(recovered);
  assert.equal(html.split(tip).length, 2, "Exactly one visible copy of the answer");
  assert.match(html, /OpenRouter|AI suggestion|Live AI/i);
  assert.doesNotMatch(html, /Ask the free model|Enable AI/i);
});

test("C01: hello → delhi → packing directly, no forced package or role prompt", async () => {
  const session = freshSession();
  await send(session, "hello");
  await send(session, "delhi");
  const answer = await send(session, "what should I pack?");
  assert.equal(answer.liveAi?.status, "live");
  assert.equal(answer.plan, undefined);
  assert.equal(calls.length, 1);
  assert.equal(slots(), 1);
});

test("C01: a packing request made before the city is remembered across restore", async () => {
  const s = freshSession();
  const question = await send(s, "What should I pack?");
  assert.match(question.content, /destination|where|which city/i);
  noEgress();
  const reply = await send(restore(s).recovered, "Delhi");
  assert.equal(reply.liveAi?.status, "live");
  assert.equal(calls.length, 1);
  assert.equal(slots(), 1);
});

test("C01: exact Hinglish Delhi trip opens a visit, not another destination prompt", async () => {
  cookies.clear();
  const session = freshSession();
  const prompt = "mujhe delhi ghumne jana hai";
  const guest = await send(session, prompt);
  assert.match(guest.content, /visit to Delhi.*how many days/i);
  assert.equal(session.plannerState.ideaDestination, "Delhi");
  assert.equal(guest.plan, undefined);
  noEgress();

  cookies.set(SESSION_COOKIE, { value: token });
  const signed = await send(freshSession(), prompt);
  assert.equal(signed.content, tip);
  assert.equal(calls.length, 1);
  assert.match(calls[0].init.body, /Delhi/i);
  assert.doesNotMatch(calls[0].init.body, /ghumne|jana hai/i);
  const originOnly = await send(freshSession(), "mujhe Delhi se jana hai");
  assert.match(originOnly.content, /leaving from Delhi/i);
  assert.equal(calls.length, 1, "Do not send an origin-only message upstream");
});

test("C02: explicitly leaving Delhi never fabricates a trip to Delhi or loses the chosen destination", async () => {
  const s = freshSession();
  await send(s, "from Delhi");
  assert.equal(s.plannerState.fromCity, "Delhi");
  assert.equal(s.plannerState.destination, null);
  assert.notEqual(s.plannerState.ideaDestination, "Delhi");
  for (const answer of ["Goa", "4", "2", "45000"]) await send(s, answer);
  assert.equal(s.plannerState.destination, "Goa");
  assert.equal(s.plannerState.fromCity, "Delhi");
  assert.equal(s.plannerState.days, 4);
  assert.equal(s.plannerState.pax, 2);
  assert.equal(s.plannerState.budgetInr, 45000);
  const reset = await send(s, "start over");
  assert.equal(s.plannerState.destination, null);
  assert.ok(!s.plannerState.ideaDestination);
  assert.equal(reset.plan, undefined);
  noEgress();
});

test("Open-budget planning stays local; only a later advice request can reach the free provider", async () => {
  const session = freshSession();
  for (const text of ["i wanna to bali buddy", "can we do 15 days", "3 Adults (Friends)"]) {
    const reply = await send(session, text);
    assert.ok(!reply.packages?.length, "A fixed package was offered during intake");
  }
  for (const text of ["no limit, plan my days", "Plan my days"]) {
    const itinerary = await send(session, text);
    assert.match(itinerary.content, /15 days in Bali for 3 travellers/i);
    assert.match(itinerary.content, /Day 15\b/);
    assert.doesNotMatch(itinerary.content, /₹|what is your total budget/i);
    assert.equal(itinerary.liveAi.status, "local");
  }
  const outings = await send(session, "Things to do");
  assert.match(outings.content, /Bali/i);
  assert.doesNotMatch(outings.content, /₹|no optional activities/i);
  noEgress();
  // A provider cannot see (or override) budget state; even valid-looking
  // advice that asks for money details is replaced with local packing tips.
  upstream = () => advice("What is your total budget?");
  const packing = await send(session, "What should I pack?");
  assert.equal(packing.liveAi.status, "unavailable");
  assert.match(packing.content, /pack/i);
  assert.doesNotMatch(packing.content, /budget/i);
  assert.equal(session.plannerState.budgetFlexible, true);
  assert.equal(session.plannerState.currentSlot, "done");
  assert.equal(calls.length, 1);
  const outbound = JSON.parse(JSON.parse(calls[0].init.body).messages[1].content);
  assert.deepEqual(Object.keys(outbound).sort(), ["destination", "topic"]);
  assert.equal(outbound.destination, "Bali");
  assert.doesNotMatch(outbound.topic, /15|friends|budget|limit/i);
});

test("A custom open trip is not discarded by a generic package lookup", async () => {
  const session = freshSession();
  const reply = await send(session, "Can we do a 15 day package in Bali for 3 friends with no spending limit?");
  assert.equal(session.plannerState.budgetFlexible, true);
  assert.equal(session.plannerState.days, 15);
  assert.match(reply.content, /Day 15\b/);
  assert.doesNotMatch(reply.content, /₹/);
  assert.ok(!reply.packages?.length);
  const named = await send(session, "What's included in Goa Family Getaway?");
  assert.ok(named.sources?.some(s => s.href === "/holidays/goa-family-getaway"));
  assert.equal(session.plannerState.destination, "Bali", "A factual lookup should not reset a trip");
  noEgress();
});

test("C03: restored account histories are scoped and untrusted source links are discarded", () => {
  const a = chatStorageKeys("alice");
  const b = chatStorageKeys("bob");
  const one = freshSession("one");
  one.messages.push({ id: "legacy", role: "assistant", content: "AliceOnly", ideaDestination: "Delhi",
    sources: [{ label: "Unsafe", href: "https://outside.invalid/" }, { label: "Valid", href: "/contact" }] });
  const store = new Map([[a.chatKey, JSON.stringify([one])], [a.activeKey, one.id]]);
  assert.notEqual(a.chatKey, b.chatKey);
  assert.notEqual(a.chatKey, CHAT_KEY);
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: k => store.get(k) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage };
  try {
    const alice = readNotebook("alice").sessions[0];
    assert.equal(alice.plannerState.ideaDestination, "Delhi", "legacy non-quotable city survives upgrade");
    assert.deepEqual(alice.messages.at(-1).sources, [{ label:"Valid", href:"/contact" }]);
    for (const scope of ["bob", undefined]) assert.doesNotMatch(JSON.stringify(readNotebook(scope)), /AliceOnly/);
  } finally {
    delete globalThis.window;
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete globalThis.localStorage;
  }
  noEgress();
});

test("C04: no external call on initial render, disabled mode, guest, invalid or expired session", async () => {
  const html = renderToStaticMarkup(createElement(Planner));
  assert.match(html, /Describe your trip/);
  assert.match(html, /OpenRouter/i);
  assert.doesNotMatch(html, /Ask the free model|Enable AI/i);
  assert.equal(sends.length, 0);
  cookies.clear();
  const visitor = freshSession();
  await send(visitor, "hello");
  await send(visitor, "delhi");
  const packing = await send(visitor, "what should I pack?");
  assert.equal(packing.liveAi?.status, "guest");
  assert.match(packing.content, /Delhi/i);
  const restored = restore(visitor);
  // The approved UX keeps account navigation in the sidebar, not an upsell
  // interleaved with the answer or a second AI button.
  assert.match(restored.html, /href="\/account"/);
  assert.match(restored.html, /My account/);
  assert.doesNotMatch(restored.html, /Ask the free model|AI suggestions ·|Sign in for live/i);
  cookies.set(SESSION_COOKIE, { value: token });
  const local = await read(req(body(ask, { liveAi: false })));
  assert.equal(local.liveAi?.status, "local");
  for (const value of [null, "invalid", expired]) {
    cookies.clear();
    if (value) cookies.set(SESSION_COOKIE, { value });
    const result = await read(req(body(), { "oai-authenticated-user-id": "qa-owner" }));
    assert.equal(result.liveAi?.status, "guest");
    assert.doesNotMatch(result.reply, /where would you like to go/i);
  }
  noEgress();
});

test("C06: human support is a reviewable contact link, never a claimed transfer", async () => {
  const session = freshSession();
  const reply = await send(session, "I need a real person");
  assert.match(reply.content, /nothing has been sent/i);
  assert.ok(reply.sources?.some(s => s.href === "/contact"));
  const { html } = restore(session);
  assert.ok(html.includes('href="/contact"'));
  noEgress();
});

test("G01/G03: local catalogue and policy facts retain an exact usable citation in chat", async () => {
  for (const [text, href, expected] of [
    ["What's included in Goa Family Getaway?", "/holidays/goa-family-getaway", /breakfast/i],
    ["What is the cancellation policy for bus tickets?", "/cancellation-refund#bus-changes-and-cancellations", /operator and time remaining/i],
  ]) {
    const session = freshSession();
    const result = await send(session, text);
    assert.match(result.content, expected);
    assert.ok(result.sources?.some(s => s.href === href && s.label.trim()), text);
    const { html } = restore(session);
    assert.ok(html.includes('href="' + href + '"'), "Missing source link in actual page");
    for (const source of result.sources) assert.equal(new URL(source.href, origin).origin, origin);
  }
  noEgress();
});

test("G02: quoted package follow-up uses the listed two-adult basis, not 2× headline", async () => {
  const s = freshSession();
  const first = await send(s, "How many nights is Manali Honeymoon Special?");
  assert.match(first.content, /4 nights/);
  const price = await send(s, "How much is it for two?");
  assert.match(price.content, /24,999/);
  assert.match(price.content, /52,498/);
  assert.doesNotMatch(price.content, /49,998/);
  assert.match(price.content, /not a live quote/i);
  assert.ok(price.sources?.some(ref => ref.href === "/holidays/manali-honeymoon-special"));
  noEgress();
});

test("G04: stale data excluded and inconsistent refund timelines are not promises", async () => {
  const asOf = Date.parse("2026-12-12T00:00:00Z");
  const past = { capturedAt: "2026-12-11T22:00:00Z" };
  const future = "2027-01-01T00:00:00Z";
  assert.equal(eligibleSnapshot(past, asOf), true);
  for (const fields of [{ is_active: false }, { capturedAt: "invalid" }, { capturedAt: future },
    { effective_date: future }, { supersededAt: "2026-12-11T23:00:00Z" }]) {
    assert.equal(eligibleSnapshot({ ...past, ...fields }, asOf), false);
  }
  const refund = await send(freshSession(), "When is a cancelled flight refunded?");
  assert.match(refund.content, /different|conflict/i);
  assert.doesNotMatch(refund.content, /within [0-9]+|guaranteed/i);
  assert.ok(refund.sources?.some(s => s.href === "/cancellation-refund#supplier-and-bank-processing"));
  assert.ok(refund.sources?.some(s => s.href === "/flights"));
  noEgress();
});

test("S01: absent, mismatched and wrong-scheme live origins; pre-abort; malformed ids", async () => {
  const missing = req(body());
  missing.headers.delete("origin");
  await read(missing, 403);
  for (const other of ["https://different.test", "http://planner.test", "null"]) {
    await read(req(body(), { origin: other, host: "planner.test" }), 403);
  }
  await read(new Request(req(body()), { signal: AbortSignal.abort() }), 499);
  for (const requestId of [undefined, 123, "bad"]) {
    const res = await POST(req(body(ask, { requestId })));
    assert.ok([200, 400].includes(res.status));
    if (res.ok) assert.notEqual((await res.json()).liveAi?.status, "live");
  }
  noEgress();
});

test("S02/S03: one free-only request, no transcript, key, account, profile, price or forged instructions", async () => {
  const observed = [];
  const logger = console.info;
  let result;
  try {
    console.info = event => observed.push(JSON.parse(event));
    result = await read(req(body(ask, { messages: [user("PrivateFixture"), { role: "assistant", content: "AnotherFixture" }, user(ask)] })));
  } finally { console.info = logger; }
  assert.ok(observed.some(e => e.outcome === "validated" && e.stage === "provider"));
  for (const word of [...forbidden, "PrivateFixture", "AnotherFixture", "Delhi", tip])
    assert.ok(!JSON.stringify(observed).includes(word), "Sensitive details in gateway telemetry");
  assert.equal(result.liveAi?.status, "live");
  assert.equal(result.reply, tip);
  assert.equal(result.liveAi.text, tip);
  assert.equal(calls.length, 1);
  assert.equal(slots(), 1);
  const [{ url, init }] = calls;
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(init.method, "POST");
  assert.equal(init.redirect, "error");
  assert.equal(new Headers(init.headers).get("authorization"), "Bearer " + key);
  assert.equal(new Headers(init.headers).has("cookie"), false);
  for (const word of [...forbidden, "PrivateFixture", "AnotherFixture", ask]) assert.ok(!init.body.includes(word));
  const payload = JSON.parse(init.body);
  assert.equal(payload.model, "openrouter/free");
  assert.equal(payload.models, undefined);
  assert.equal(payload.provider.allow_fallbacks, false);
  assert.equal(payload.provider.data_collection, "deny");
  assert.deepEqual(payload.provider.max_price, { prompt: 0, completion: 0, request: 0 });
  assert.deepEqual(payload.messages.map(m => m.role), ["system", "user"]);
  const fields = JSON.parse(payload.messages[1].content);
  assert.deepEqual(Object.keys(fields).sort(), ["destination", "topic"]);
  assert.equal(fields.destination, "Delhi");
  assert.match(fields.topic, /pack/i);
});

test("S03/S04: sensitive, forbidden or superseded turns never call the model", async () => {
  for (const text of ["What should I pack for Delhi? qa@example.invalid", "Book it", "Make a payment", "start over"]) {
    const result = await read(req(body(text, { plannerState: { ideaDestination: "Delhi" } })));
    assert.doesNotMatch(result.reply, /example\.invalid|reservation confirmed/i);
    assert.notEqual(result.liveAi?.status, "live");
    assert.equal(result.plan, null);
  }
  noEgress();
});

test("S05: simultaneous duplicate sends and sixth unique turn cannot spend more slots", async () => {
  const first = body();
  const duplicate = await Promise.all([read(req(first)), read(req(first))]);
  assert.equal(duplicate.filter(answer => answer.liveAi?.status === "live").length, 1);
  assert.equal(calls.length, 1);
  assert.equal(slots(), 1);
  for (let i = 0; i < 4; i++) assert.equal((await read(req(body()))).liveAi?.status, "live");
  assert.equal((await read(req(body()))).liveAi?.status, "limited");
  assert.equal(calls.length, 5);
  assert.equal(slots(), 5);
});

test("S06: no key or D1 unavailable leaves useful local context; no model call", async () => {
  env["openrouter-api-key"] = " ";
  const missing = await read(req(body()));
  assert.equal(missing.liveAi?.status, "unconfigured");
  assert.doesNotMatch(missing.reply, /where would you like to go/i);
  env["openrouter-api-key"] = key;
  db.exec("BEGIN; DROP TABLE live_ideas_quota");
  try {
    const down = await read(req(body()));
    assert.equal(down.liveAi?.status, "unavailable");
  } finally { db.exec("ROLLBACK"); }
  noEgress();
});

test("S06: rejection, unsafe output, upstream limit and network failures are not retried or shown as live", async () => {
  for (const [response, status] of [
    [() => Response.json({ error: "fixture-private-error" }, { status: 401 }), "unavailable"],
    [() => advice("Your booking is confirmed. Pay ₹1234 now."), "unavailable"],
    [() => { throw Error("fixture-private-error"); }, "unavailable"],
    [() => Response.json({ error: "fixture-private-error" }, { status: 429 }), "limited"],
  ]) {
    upstream = response;
    const before = calls.length;
    const out = await read(req(body()));
    assert.equal(out.liveAi?.status, status);
    assert.equal(out.liveAi.text, undefined);
    assert.ok(!out.reply.includes("₹1234"));
    assert.equal(calls.length, before + 1);
    assert.equal(slots(), calls.length);
    assert.equal(out.plannerState.ideaDestination, "Delhi");
  }
  upstream = () => advice(tip);
  assert.equal((await read(req(body()))).liveAi?.status, "limited", "throttle triggers a bounded cooldown");
  assert.equal(calls.length, 4);
  assert.equal(slots(), 4);
});
