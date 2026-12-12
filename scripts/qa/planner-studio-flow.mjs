// node --import tsx --test scripts/qa/planner-studio-flow.mjs
// A destination a traveller can hand off from a service must be usable after
// Send, not only visible in the textarea. No network, accounts or live keys.
import assert from "node:assert/strict";
import { register } from "node:module";
import { after, test } from "node:test";

globalThis.plannerQA = { cookies: new Map() };
register("./planner-loader.mjs", import.meta.url);
const { POST } = await import("@/app/api/ai/chat/route");
const { catalogueDraftPlaces } = await import("@/app/planner/catalogue-draft-places");
const { catalogueDraft, freshSession, readNotebook, requestReply, CHAT_KEY, ACTIVE_KEY } =
  await import("@/app/planner/chat-store");
const { canonicalIdeasDestination } = await import("@/lib/ai/idea-destination");
const { chatTurn, readTripContext } = await import("@/lib/ai/chat-turn");
const original = globalThis.fetch, origin = "https://planner.test", api = "/api/ai/chat";
let external = 0;
const post = body => POST(new Request(origin + api, {
  method: "POST", headers: { origin, "content-type": "application/json" }, body,
}));
globalThis.fetch = (path, init) => {
  if (path !== api || init.method !== "POST") {
    external++;
    throw Error("Unexpected network request");
  }
  return post(init.body);
};
after(() => { globalThis.fetch = original; assert.equal(external, 0); });

async function send(chat, ...turns) {
  for (const content of turns) {
    const message = { id: crypto.randomUUID(), role: "user", content, before: chat.plannerState };
    chat = await requestReply({ ...chat, messages: [...chat.messages, message] },
      new AbortController().signal, { liveAi: true });
    const expected = content === "mujhe delhi ghumne jana hai" ? "guest" : "local";
    assert.equal(chat.messages.at(-1).liveAi?.status, expected, content);
  }
  return chat;
}

function restore(chat) {
  const storage = new Map([[CHAT_KEY, JSON.stringify([chat])], [ACTIVE_KEY, chat.id]]);
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: key => storage.get(key) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage };
  try {
    const session = readNotebook().sessions[0];
    assert.equal(session.id, chat.id);
    return session;
  } finally {
    delete globalThis.window;
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
}

test("Every published draft starts a known local intake, including non-quotable service places", async () => {
  assert.ok(catalogueDraftPlaces.includes("Hyderabad"));
  for (const place of catalogueDraftPlaces) {
    const draft = catalogueDraft("?destination=" + encodeURIComponent(place));
    assert.equal(draft, "Plan a trip to " + place);
    const chat = await send(freshSession(), draft);
    const state = chat.plannerState, reply = chat.messages.at(-1);
    assert.equal(reply.plan, undefined);
    assert.equal(reply.feasibility, undefined);
    const canonical = canonicalIdeasDestination(place);
    if (canonical && (place === canonical || place.startsWith(canonical + ", "))) {
      assert.equal(state.ideaDestination || state.destination, canonical, place);
      assert.equal(state.outlineDestination, undefined);
    } else {
      assert.equal(state.outlineDestination, place);
      assert.equal(state.ideaDestination, undefined);
      assert.equal(state.destination, null);
      assert.equal(state.currentSlot, "days");
      assert.ok(reply.content.includes(place));
    }
  }
});

test("Large group and why questions don't get stuck repeating intake", () => {
  const bali = readTripContext({ destination: "Bali", days: 4 });
  for (const prompt of ["56", "56 travellers"]) {
    const out = chatTurn(prompt, bali);
    assert.match(out.reply, /56 travellers.*custom quote/i);
    assert.equal(out.plannerState.pax, null);
    assert.equal(out.plannerState.days, 4);
    assert.equal(out.sources[0].href, "/contact");
    assert.equal(out.plan, null);
  }
  assert.match(chatTurn("why you asking that", bali).reply, /Group size affects rooms, transport/);
  const sized = chatTurn("3 adults", bali).plannerState;
  assert.match(chatTurn("why do you need it?", sized).reply, /No budget cap/);
  assert.match(chatTurn("no budget cap", sized).reply, /4 days in Bali/);
});

test("A Hyderabad draft clears a priced trip, survives reload, and cannot trigger provider or pricing", async () => {
  let chat = await send(freshSession(), "Plan 4 days in Goa for 2 adults from Mumbai under ₹2,00,000");
  assert.equal(chat.messages.at(-1).plan?.destination, "Goa");
  chat = await send(chat, catalogueDraft("?destination=Hyderabad"));
  assert.equal(chat.plannerState.outlineDestination, "Hyderabad");
  for (const field of ["destination", "days", "pax", "budgetInr"])
    assert.equal(chat.plannerState[field], null, field);
  const days = await send(restore(chat), "3");
  assert.equal(days.plannerState.currentSlot, "pax");
  const complete = await send(restore(days), "2 Adults (Couple)");
  const last = complete.messages.at(-1);
  assert.equal(complete.plannerState.currentSlot, "done");
  assert.match(last.content, /3 days in Hyderabad for 2 travellers/);
  assert.equal(last.content.match(/\*\*Day \d+:/g).length, 3);
  assert.match(last.content, /unpriced outline/);
  assert.doesNotMatch(last.content, /Goa|Mumbai|₹|no budget cap/i);
  assert.equal(last.plan, undefined);
  assert.equal(last.feasibility, undefined);
  assert.equal(last.packages, undefined);
  const packed = await send(restore(complete), "What should I pack?");
  assert.match(packed.messages.at(-1).content, /Hyderabad.*pack/i);
  const cost = await send(packed, "How much?");
  assert.match(cost.messages.at(-1).content, /unpriced|can’t verify/);
  const contact = await send(cost, "Draft an enquiry");
  assert.equal(contact.messages.at(-1).sources[0].href, "/contact");
  assert.match(contact.messages.at(-1).content, /nothing has been sent/i);
  const switched = await send(contact, "Bali");
  assert.equal(switched.plannerState.destination, "Bali");
  assert.equal(switched.plannerState.currentSlot, "days");
  assert.equal(switched.plannerState.outlineDestination, undefined);
});

test("Edits keep the new outline unpriced, not a claim the supplied budget is sufficient", async () => {
  const chat = await send(freshSession(), "Plan a trip to Hyderabad for 4 days with 3 friends under ₹55,000");
  assert.match(chat.messages.at(-1).content, /4 days in Hyderabad for 3 travellers/);
  assert.doesNotMatch(chat.messages.at(-1).content, /₹|no budget cap|fits your budget/i);
  const updated = await send(restore(chat), "from Mumbai", "make it 5 days");
  assert.equal(updated.plannerState.fromCity, "Mumbai");
  assert.match(updated.messages.at(-1).content, /5 days in Hyderabad for 3 travellers \(friends\)/);
  const unknown = await send(updated, "Plan a trip to Atlantis");
  assert.equal(unknown.plannerState.outlineDestination, undefined);
  assert.equal(unknown.messages.at(-1).sources[0].href, "/contact");
});

test("A specific city does not turn into a different trip or a broader package", async () => {
  for (const [place, other] of [["Abu Dhabi", "Dubai"], ["Mumbai", "Maharashtra"], ["Bangkok", "Thailand"]]) {
    const chat = await send(freshSession(), catalogueDraft("?destination=" + encodeURIComponent(place)), "4 days", "2 adults");
    assert.ok(chat.messages.at(-1).content.includes("4 days in " + place + " for 2 travellers"));
    assert.ok(!chat.messages.at(-1).content.includes(other));
    const packing = await send(restore(chat), "What should I pack?");
    assert.ok(packing.messages.at(-1).content.includes(place));
    assert.equal(packing.plannerState.ideaDestination, undefined);
  }
  const typed = await send(freshSession(), "Plan 5 days in Manali for a couple");
  assert.equal(typed.plannerState.destination, "Himachal");
  assert.equal(typed.plannerState.outlineDestination, undefined);
});

test("Non-reviewable and mixed service contexts are rejected before egress", async () => {
  for (const plannerState of [
    { outlineDestination: "Goa" }, { outlineDestination: "Atlantis" },
    { outlineDestination: "Hyderabad", destination: "Bali" },
    { outlineDestination: "Hyderabad", budgetInr: 60000 },
    { outlineDestination: "Hyderabad", ideaDestination: "Delhi" },
    { outlineDestination: "Hyderabad", pendingTopic: "packing" },
  ]) {
    const result = await post(JSON.stringify({
      plannerState, messages: [{ role: "user", content: "What should I pack?" }],
      liveAi: true, requestId: crypto.randomUUID(),
    }));
    assert.equal(result.status, 400);
    assert.equal((await result.json()).code, "INVALID_CONTEXT");
  }
});

test("Delhi: a duration reply after the Hinglish visit request stays local and remembers the visit", async () => {
  for (const answer of ["3", "3 days"]) {
    const initial = await send(freshSession(), "mujhe delhi ghumne jana hai");
    assert.match(initial.messages.at(-1).content, /how many days/i);
    const chat = await send(restore(initial), answer);
    assert.match(chat.messages.at(-1).content, /3 days in Delhi.*middle day/i);
    assert.doesNotMatch(chat.messages.at(-1).content, /₹|estimate|how many days/i);
    assert.equal(chat.plannerState.ideaDestination, "Delhi");
    assert.equal(chat.plannerState.days, 3);
    assert.equal(chat.plannerState.destination, null);
    assert.equal(chat.messages.at(-1).plan, undefined);
    const revised = await send(restore(chat), "4 days instead");
    assert.match(revised.messages.at(-1).content, /4 days in Delhi.*next 2 days/i);
  }
});
