// node --test scripts/qa/planner-optional-budget.mjs
// Exercise the planner's guest Send path, including both JSON boundaries and
// notebook restoration. No account, network, database or provider is needed.
import assert from "node:assert/strict";
import { register } from "node:module";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

globalThis.plannerQA = { cookies: new Map() };
register("./planner-loader.mjs", import.meta.url);
const { POST } = await import("@/app/api/ai/chat/route");
const { PlannerConversation } = await import("@/app/planner/PlannerConversation");
const { ACTIVE_KEY, CHAT_KEY, freshSession, readNotebook, requestReply } = await import("@/app/planner/chat-store");

const origin = "https://planner.test";
let external = 0;
globalThis.fetch = async (path, init) => {
  if (path !== "/api/ai/chat" || init.method !== "POST") {
    external++;
    throw Error("Unexpected network request");
  }
  const headers = new Headers(init.headers);
  headers.set("origin", origin);
  return POST(new Request(origin + path, { ...init, headers }));
};
after(() => assert.equal(external, 0));

const bali = ["i wanna to bali buddy", "can we do 15 days", "3 Adults (Friends)"];
async function send(chat, ...turns) {
  for (const content of turns) {
    const question = { id: crypto.randomUUID(), role: "user", content, before: chat.plannerState };
    chat = await requestReply({ ...chat, messages: [...chat.messages, question], chips: [] },
      new AbortController().signal, { liveAi: true });
    assert.equal(chat.messages.at(-1).role, "assistant");
  }
  return chat;
}

function restore(chat) {
  const storage = new Map([[CHAT_KEY, JSON.stringify([chat])], [ACTIVE_KEY, chat.id]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: k => storage.get(k) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage };
  try {
    const session = readNotebook().sessions[0];
    assert.equal(session.id, chat.id);
    return { session, html: renderToStaticMarkup(createElement(PlannerConversation)) };
  } finally {
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
}

function assertOpen(chat) {
  const state = chat.plannerState;
  assert.equal(state.currentSlot, "done", chat.messages.at(-1).content);
  assert.equal(state.budgetFlexible, true);
  assert.equal(state.budgetInr, null, "An open budget is not a large numeric cap");
  assert.equal(state.perPersonInr, undefined);
  assert.equal(state.destination, "Bali");
  assert.equal(state.days, 15);
  assert.equal(state.pax, 3);
  assert.equal(state.travelStyle, "Friends");
  const reply = chat.messages.at(-1);
  assert.doesNotMatch(reply.content, /what is your total budget|₹|\bINR\s*\d|5D\/4N|reservation confirmed/i);
  assert.equal(reply.plan, undefined, "An outline must not be a priced or saveable package");
  assert.equal(reply.feasibility, undefined);
  assert.ok(!reply.packages?.length);
  assert.ok(!chat.chips.some(c => c.startsWith("₹")));
}

function assertItinerary(chat) {
  assertOpen(chat);
  const { content } = chat.messages.at(-1);
  assert.match(content, /Bali/i);
  assert.match(content, /Ubud/i);
  assert.match(content, /3 (?:friends|travel+ers|adults)/i);
  const days = [...content.matchAll(/\bday (\d+):\s*\S/gi)].map(match => Number(match[1]));
  assert.deepEqual(days, Array.from({ length: 15 }, (_, i) => i + 1));
}

for (const answer of [
  "no limit", "no budget cap", "budget ki koi limit nahi hai", "skip budget", "not sure yet", "budget flexible",
]) {
  test("Bali: “" + answer + "” completes the trip on the first answer", async () => {
    const waiting = await send(freshSession(), ...bali);
    assert.equal(waiting.plannerState.currentSlot, "budgetInr");
    const complete = await send(waiting, answer);
    assertItinerary(complete);
    const { session, html } = restore(complete);
    assertItinerary(session);
    assert.ok(html.includes('placeholder="Ask a follow-up"'), "The composer is still asking for a budget");
    assert.ok(!/Save trip|Over your budget|>Plan it</i.test(html), "A stale priced action survived the switch");
  });
}

test("Bali: offer a visible no-cap answer before More options, and accept it by name", async () => {
  const start = await send(freshSession(), bali[0]);
  assert.ok(!start.messages.at(-1).packages?.length, "Don't preselect a five-day package before asking duration");
  const waiting = await send(start, bali[1], bali[2]);
  const { html } = restore(waiting);
  assert.ok(/<button[^>]*>No budget cap<\/button>/i.test(html), "No visible no-cap chip");
  assertItinerary(await send(waiting, "No budget cap"));
});

test("Pre-fix chat can recover in place, without restarting or selecting the old five-day package", async () => {
  const old = await send(freshSession(), ...bali);
  delete old.plannerState.budgetFlexible;
  old.chips = ["₹20,000", "₹35,000", "₹50,000"];
  old.messages[2].packages = [{
    id: "legacy-bali", title: "Bali Jungle Swing", destination: "Bali",
    durationDays: 5, durationNights: 4, hotelIncluded: "Ubud", pricePerPerson: 31999,
  }];
  const last = old.messages.at(-1);
  old.messages.push(
    { id: "old-question", role: "user", content: "no limit", before: old.plannerState },
    { ...last, id: "old-repeat", content: "What is your total budget for 3 travellers in Bali?" },
  );
  const { session, html } = restore(old);
  assert.ok(/<button[^>]*>No budget cap<\/button>/i.test(html), "Old chips still require a number");
  assert.ok(!html.includes(">Plan it<"), "The old offer could silently shorten the trip");
  // Regenerate the old answer using the actual pre-turn snapshot.
  const messages = session.messages.slice(0, -1);
  const retry = await requestReply({ ...session, messages, plannerState: messages.at(-1).before, chips: [] },
    new AbortController().signal, { liveAi: true });
  assert.equal(retry.messages.length, session.messages.length);
  assertItinerary(retry);
  assertItinerary(await send(session, "no budget cap"));
});

test("Bali: both screenshot answers in sequence, then a real cap and a correction", async () => {
  const chat = await send(freshSession(), ...bali, "no limit", "no budget cap");
  assertOpen(chat);
  assert.equal(chat.messages.filter(m => /\bDay 15:/i.test(m.content)).length, 1, "No repeated itinerary");
  const low = await send(restore(chat).session, "₹20,000");
  assert.notEqual(low.plannerState.budgetFlexible, true);
  assert.equal(low.plannerState.budgetInr, 20000);
  assert.equal(low.messages.at(-1).feasibility?.feasible, false);
  assert.equal(low.messages.at(-1).plan, undefined);
  const fixed = await send(low, "Set budget to ₹5,00,000");
  const plan = fixed.messages.at(-1).plan;
  assert.equal(plan.budgetInr, 500000);
  assert.equal(plan.destination, "Bali");
  assert.equal(plan.pax, 3);
  assert.equal(plan.daysList.length, 15);
  assert.equal(plan.packageSlug, null, "The five-day Bali package cannot cover fifteen days");
  assert.ok(plan.estimatedTotalInr > 20000 && plan.estimatedTotalInr < plan.budgetInr);
  assertItinerary(await send(fixed, "no budget cap"));
});

test("An early no-cap answer survives missing details and reload, without inventing days or party size", async () => {
  const early = await send(freshSession(), "Bali with no budget cap");
  assert.equal(early.plannerState.currentSlot, "days");
  assert.equal(early.plannerState.pax, null);
  const days = await send(restore(early).session, bali[1]);
  assert.equal(days.plannerState.currentSlot, "pax");
  assertItinerary(await send(days, bali[2]));
});

test("Waiving a pending per-person budget prevents a later party size from reviving it", async () => {
  const early = await send(freshSession(), "Bali under ₹20,000 per person");
  assert.equal(early.plannerState.perPersonInr, 20000);
  const waived = await send(early, "no limit");
  assert.equal(waived.plannerState.perPersonInr, undefined);
  assertItinerary(await send(restore(waived).session, bali[2], bali[1]));
});

test("A limit on something else is not a waiver of the budget", async () => {
  const waiting = await send(freshSession(), ...bali, "no limit on days");
  assert.notEqual(waiting.plannerState.budgetFlexible, true);
  assert.equal(waiting.plannerState.budgetInr, null);
  assert.equal(waiting.messages.at(-1).plan, undefined);
});

test("The API rejects contradictory or non-boolean open-budget snapshots", async () => {
  // Go straight to the handler: the normal client drops conflicting flags.
  for (const plannerState of [
    { budgetFlexible: "true" }, { budgetFlexible: 1 },
    { budgetFlexible: true, budgetInr: 50000 }, { budgetFlexible: true, perPersonInr: 20000 },
  ]) {
    const response = await POST(new Request(origin + "/api/ai/chat", {
      method: "POST", headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: "Bali" }], plannerState }),
    }));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "INVALID_CONTEXT");
  }
});

test("Open budget is not Bali-specific and does not leak into a new trip", async () => {
  const goa = await send(freshSession(), "Plan 4 days in Goa for 2 adults with no budget cap");
  assert.equal(goa.plannerState.budgetFlexible, true);
  assert.equal(goa.plannerState.currentSlot, "done");
  assert.match(goa.messages.at(-1).content, /Goa/i);
  const next = await send(goa, "start over", ...bali);
  assert.equal(next.plannerState.currentSlot, "budgetInr");
  assert.notEqual(next.plannerState.budgetFlexible, true);
});
