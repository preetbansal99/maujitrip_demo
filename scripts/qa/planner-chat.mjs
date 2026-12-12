// Run in its own process: node scripts/qa/planner-chat.mjs
// No preview server, credentials, real accounts or network access are required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../../drizzle/0000_planner.sql", import.meta.url), "utf8"));
const ownerA = "a".repeat(64), ownerB = "b".repeat(64);
const network = [];
globalThis.fetch = async () => { network.push("fetch"); throw new Error("Unexpected network access"); };
// Only translate the D1 call surface. The application executes its real SQL and constraints.
globalThis.plannerQA = {
  owner: null,
  DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...args) => ({
        first: () => statement.get(...args) ?? null,
        all: () => ({ results: statement.all(...args) }),
        run: () => ({ meta: statement.run(...args) }),
      }) };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const rows = statements.map(statement => statement.all());
        db.exec("COMMIT");
        return rows;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  },
};

register("./planner-loader.mjs", import.meta.url);
const chat = await import("@/app/api/ai/chat/route");
const plans = await import("@/app/api/plans/route");
const saved = await import("@/app/api/plans/[id]/route");
const preferences = await import("@/app/api/ai/memory/route");
const { default: Planner } = await import("@/app/planner/page");
const { PlannerConversation } = await import("@/app/planner/PlannerConversation");
const { TripComposer } = await import("@/app/planner/TripComposer");
const { sensitiveTripText } = await import("@/lib/ai/chat-privacy");
const { default: Archive } = await import("@/app/planner/saved/page");
const { default: Detail } = await import("@/app/planner/[id]/page");
const { freshSession, requestReply, CHAT_KEY, ACTIVE_KEY } = await import("@/app/planner/chat-store");
const prompt = "Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000";
const ctx = id => ({ params: Promise.resolve({ id }) });
const origin = "https://planner.test";
const request = (path, body, method = "POST") => new Request(origin + path, {
  method, headers: { "content-type": "application/json", origin }, body: JSON.stringify(body),
});
async function json(promise, status = 200) {
  const response = await promise;
  assert.equal(response.status, status);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  return response.json();
}

// Bridge the actual client transport to the in-process route without a network call.
const unexpectedRequest = globalThis.fetch;
let offline = false;
globalThis.fetch = async (path, init) => {
  if (path !== "/api/ai/chat" || init?.method !== "POST") return unexpectedRequest();
  if (offline) return new Response("Offline", { status: 503 });
  const result = await chat.POST(new Request(origin + path, init));
  const body = await json(result.clone());
  assert.equal(body.ok, true);
  assert.equal(body.source, "demo-rules");
  return result;
};

function thread(id, title) { return { ...freshSession(id), title }; }
async function send(session, text) {
  const { messages, plannerState } = session;
  const user = { id: "user-" + messages.length, role: "user", content: text, before: plannerState };
  const next = await requestReply({ ...session, messages: [...messages, user] }, new AbortController().signal);
  Object.assign(session, next);
  const reply = session.messages.at(-1);
  assert.equal(reply.role, "assistant");
  assert.ok(reply.content.trim());
  return reply;
}
function restored(chats, active = chats[0]?.id) {
  const records = new Map([
    [CHAT_KEY, JSON.stringify(chats)],
    [ACTIVE_KEY, active],
  ]);
  // Newer Node releases expose a getter-only localStorage global.
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: key => records.get(key) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage };
  try { return renderToStaticMarkup(createElement(PlannerConversation)); }
  finally {
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
}

await test("empty shell: composer, chat controls, saved plans and a visible sample-data caveat", () => {
  const markup = renderToStaticMarkup(createElement(Planner));
  assert.match(markup, /<textarea[^>]*aria-label="Describe your trip"/);
  for (const label of ["New chat", "Search chats", "Open chats", "Add trip details", "Send"]) {
    assert.ok(markup.includes(label), "Missing " + label);
  }
  assert.match(markup, /href="\/planner\/saved"/);
  assert.match(markup, /Sample prices only|not live prices/i);
  assert.doesNotMatch(markup, /data-role="user"/);
});

await test("busy composer: the stop action replaces Send without disabling the draft", () => {
  const controls = renderToStaticMarkup(createElement(TripComposer, {
    loading: true, starter: false, placeholder: "Ask a follow-up",
  }));
  assert.match(controls, /aria-label="Stop generating"/);
  assert.doesNotMatch(controls, /aria-label="Send"|<textarea[^>]*disabled/);
});

await test("restored active thread: user, four-day itinerary, hotel follow-up, actions, no duplicate plans", async () => {
  const goa = thread("chat-goa", "Mumbai to Goa");
  const other = thread("chat-other", "Other trip");
  await send(other, "Plan 6 days in Manali for 3 adults");
  const result = await send(goa, prompt);
  assert.equal(result.plan.fromCity, "Mumbai");
  assert.equal(result.plan.estimatedTotalInr, 30794);
  assert.equal(result.plan.daysList.length, 4);
  const compare = await send(goa, "Compare hotels");
  assert.ok(!compare.plan);
  assert.ok(compare.hotels.length >= 1);
  const markup = restored([other, goa], goa.id);
  assert.match(markup, /role="log"/);
  assert.match(markup, /Trip conversation/);
  assert.equal(markup.match(/data-role="user"/g)?.length, 2);
  assert.ok(markup.slice(markup.indexOf('role="log"'), markup.indexOf('aria-label="Plan your trip"')).includes(prompt));
  assert.ok(markup.includes(compare.hotels[0].name));
  assert.ok(markup.includes("Copy reply"));
  assert.equal(markup.match(/Save trip/g)?.length, 1);
  assert.doesNotMatch(markup, /Plan 6 days in Manali/);
});

await test("guided: bare numbers and button choices converge on the same sample total", async () => {
  for (const turns of [["Goa", "4", "2", "50000"], ["Goa", "4 Days", "2 Adults (Couple)", "₹50,000"]]) {
    const session = thread("chat-guided", "Goa");
    for (const text of turns) await send(session, text);
    const plan = session.messages.at(-1).plan;
    assert.equal(plan?.days, 4);
    assert.equal(plan.pax, 2);
    assert.equal(plan.budgetInr, 50000);
    assert.equal(plan.estimatedTotalInr, 45994);
    assert.match(restored([session]), /45,994/);
  }
});

await test("all destination starters lead to a usable sample plan or a priced budget correction", async () => {
  const destinations = freshSession().chips;
  const opening = renderToStaticMarkup(createElement(Planner));
  assert.ok(destinations.length >= 14);
  for (const destination of destinations) {
    assert.ok(opening.includes(destination), "Missing destination: " + destination);
    const session = thread("chat-guided", destination);
    for (const choice of [destination, "4 Days", "2 Adults (Couple)", "₹50,000"]) {
      assert.ok(session.chips.includes(choice), destination + ": " + choice + " missing");
      await send(session, choice);
    }
    let reply = session.messages.at(-1);
    if (!reply.plan) {
      assert.ok(reply.feasibility?.minRequiredInr > 50000);
      const raise = session.chips.find(chip => chip.startsWith("Set budget to"));
      assert.ok(raise, "No budget correction: " + destination);
      reply = await send(session, raise);
    }
    assert.equal(reply.plan?.destination, destination);
    assert.ok(reply.plan.estimatedTotalInr <= reply.plan.budgetInr);
    assert.match(restored([session]), /Save trip/);
  }
});

await test("follow-ups keep the route and do not duplicate a quote, claim a booking or change the total", async () => {
  const session = thread("chat-costs", "Goa");
  await send(session, prompt);
  const quote = await send(session, "Break down the cost");
  assert.match(quote.content, /Mumbai/);
  assert.match(quote.content, /30,794/);
  assert.ok(!quote.plan);
  const booking = await send(session, "Book it");
  assert.match(booking.content, /can[’']t|cannot|not book/i);
  assert.ok(!booking.plan);
  assert.equal(session.plannerState.destination, "Goa");
  assert.equal(session.plannerState.budgetInr, 45000);
});

await test("legacy interruption: no APInex retry, direct legacy replay preserves one user turn", async () => {
  const session = thread("chat-retry", "Goa");
  offline = true;
  try { await assert.rejects(send(session, prompt)); }
  finally { offline = false; }
  session.messages.push(
    { id: "u1", role: "user", content: prompt, before: session.plannerState },
    { id: "a1", role: "assistant", content: "Try again.", flaky: true },
  );
  const markup = restored([session]);
  assert.doesNotMatch(markup, /Retry message|aria-label="Regenerate"/);
  assert.equal(markup.match(/data-role="user"/g)?.length, 1);
  assert.ok(markup.includes(prompt));
  const replay = await requestReply({ ...session, messages: session.messages.slice(0, -1) }, new AbortController().signal);
  assert.equal(replay.messages.filter(m => m.role === "user").length, 1);
  assert.equal(replay.messages.at(-1).plan.estimatedTotalInr, 30794);
});

await test("legacy browser history: partial cards and contact details do not reappear", () => {
  const session = thread("chat-old", "qa@example.invalid");
  session.messages.push(
    { id: "u1", role: "user", content: "qa@example.invalid" },
    { id: "a1", role: "assistant", content: "Goa details", plan: { title: "Incomplete card" } },
  );
  session.chips = ["qa@example.invalid"];
  const markup = restored([session]);
  assert.doesNotMatch(markup, /qa@example.invalid|Incomplete card/);
  assert.match(markup, /Goa details/);
  assert.match(restored([]), /Describe your trip/);
});

await test("insufficient budget: no itinerary to save or open", async () => {
  const session = thread("chat-budget", "Goa");
  const result = await send(session, prompt.replace("45,000", "1,000"));
  assert.ok(!result.plan);
  assert.equal(result.feasibility.feasible, false);
  const markup = restored([session]);
  assert.doesNotMatch(markup, /Save trip/);
  assert.match(markup, /30,794/);
});

await test("invalid input, travel scope, and sensitive-data boundaries", async () => {
  assert.equal(sensitiveTripText("qa@example.invalid"), true);
  assert.equal(sensitiveTripText("My OTP is 000000"), true);
  assert.equal(sensitiveTripText(prompt), false);
  await json(chat.POST(request("/api/ai/chat", { messages: [] })), 400);
  const blocked = await send(thread("chat-test", "QA"), "My OTP is 000000");
  assert.ok(!blocked.plan);
  assert.doesNotMatch(blocked.content, /000000/);
  const refusal = await send(thread("chat-scope", "QA"), "Write a poem about cake.");
  assert.ok(!refusal.plan);
  assert.match(refusal.content, /travel|trip/i);
});

await test("private preferences: signed-out state, non-personal notes, owner separation", async () => {
  const post = note => preferences.POST(request("/api/ai/memory", { append: note }));
  globalThis.plannerQA.owner = null;
  await json(preferences.GET(), 401);
  await json(post("Window seat"), 401);
  globalThis.plannerQA.owner = ownerA;
  await json(post("qa@example.invalid"), 400);
  await json(post("OTP 000000"), 400);
  assert.equal((await json(post("Window seat"))).memory, "Window seat");
  globalThis.plannerQA.owner = ownerB;
  assert.equal((await json(preferences.GET())).memory, "");
});

await test("save, repeat, list, open, isolate, remove: same price and days, no transcript", async () => {
  const { plan } = await send(thread("chat-save", "Goa"), prompt);
  const post = body => plans.POST(request("/api/plans", body));
  const get = id => saved.GET(request("/api/plans/" + id, undefined, "GET"), ctx(id));
  const remove = id => saved.DELETE(request("/api/plans/" + id, undefined, "DELETE"), ctx(id));
  globalThis.plannerQA.owner = null;
  await json(post(plan), 401);
  assert.match(renderToStaticMarkup(await Archive()), /\/account/);
  globalThis.plannerQA.owner = ownerA;
  assert.match(renderToStaticMarkup(await Archive()), /No saved trips/);
  const trip = await json(post({ ...plan, estimatedTotalInr: 1, transcript: "QA placeholder" }), 201);
  assert.equal(trip.url, "/planner/" + trip.id);
  assert.equal((await json(post(plan))).id, trip.id);
  assert.equal((await json(plans.GET())).plans.length, 1);
  assert.ok(renderToStaticMarkup(await Archive()).includes(trip.url));
  const opened = await json(get(trip.id));
  assert.equal(opened.plan.estimatedTotalInr, plan.estimatedTotalInr);
  assert.equal(opened.plan.daysList.length, plan.days);
  assert.doesNotMatch(JSON.stringify(opened), /QA placeholder/);
  const markup = renderToStaticMarkup(await Detail(ctx(trip.id)));
  assert.match(markup, /Day 4/);
  assert.match(markup, /30,794/);
  assert.match(markup, /sample itinerary/);
  globalThis.plannerQA.owner = ownerB;
  assert.deepEqual((await json(plans.GET())).plans, []);
  await json(get(trip.id), 404);
  await json(remove(trip.id), 404);
  await assert.rejects(Detail(ctx(trip.id)), /QA: not found/);
  globalThis.plannerQA.owner = ownerA;
  await json(remove(trip.id));
  await json(get(trip.id), 404);
});

db.close();
assert.deepEqual(network, [], "Planner should use the demo catalog only");
