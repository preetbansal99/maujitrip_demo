// Run from the repo root: node --import tsx --test scripts/qa/chat-contract.mjs
// No server, account, database, model provider or network required.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
// Cloudflare bindings are not available in Node. These local-only contracts
// must not contact the provider even if the live gateway is imported eagerly.
globalThis.plannerQA = { cookies: new Map() };
let externalRequests = 0;
globalThis.fetch = async () => { externalRequests++; throw Error("Unexpected provider request"); };
register("./planner-loader.mjs", import.meta.url);
const { POST } = await import("@/app/api/ai/chat/route");
const { sensitiveTripText } = await import("@/lib/ai/chat-privacy");
test.after(() => assert.equal(externalRequests, 0));

const endpoint = "https://planner.test/api/ai/chat";
const user = content => ({ role: "user", content });
const assistant = content => ({ role: "assistant", content });
const prompt = "Plan 4 days in Goa for 3 from Mumbai under ₹65,000";
function request(body, options = {}) {
  return new Request(endpoint, {
    method: "POST", body, duplex: "half", ...options,
    headers: { "content-type": "application/json; charset=utf-8", ...options.headers },
  });
}
async function send(payload, status = 200, options) {
  const response = await POST(request(JSON.stringify(payload), options));
  assert.equal(response.status, status);
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  const data = await response.json();
  if (status === 200) {
    assert.equal(data.ok, true);
    assert.equal(data.source, "demo-rules");
    assert.ok(data.reply?.trim());
    assert.ok(Array.isArray(data.chips));
  } else {
    assert.equal(data.ok, false);
    assert.ok(data.error && data.code);
  }
  return data;
}
const ask = (text, plannerState) => send({ messages: [user(text)], plannerState });

test("strict role, body, trip and origin validation", async () => {
  const messages = [user("Goa")];
  await send({ messages }, 403, { headers: { origin: "https://elsewhere.invalid" } });
  await send({ messages }, 415, { headers: { "content-type": "text/plain" } });
  for (const invalid of [[], [null], [assistant("Goa")], [user(" ")], [{ role: ["user"], content: "Goa" }], [{ role: "system", content: "X" }, ...messages]]) {
    await send({ messages: invalid }, 400);
  }
  for (const plannerState of [{ days: 22 }, { pax: "3" }, { budgetInr: 0 }, { fromCity: "not a departure city" }, { destination: "constructor" }]) {
    await send({ messages, plannerState }, 400);
  }
  assert.equal((await POST(request("{bad"))).status, 400);
  assert.equal((await POST(request(new Uint8Array([255])))).status, 400);
});

test("bounds history, messages and actual bytes even without Content-Length", async () => {
  await send({ messages: new Array(11).fill(user("Hi")) }, 413);
  await send({ messages: [user("a".repeat(4001))] }, 413);
  await send({ messages: [user("Goa")] }, 413, { headers: { "content-length": "65537" } });
  await send({ messages: new Array(7).fill(user("₹".repeat(3500))) }, 413);
});

test("Stop cancels the stream and doesn't attempt to generate a reply", async () => {
  const controller = new AbortController();
  let stopped = false;
  const body = new ReadableStream({ cancel() { stopped = true; } });
  const pending = POST(request(body, { signal: controller.signal }));
  controller.abort();
  const reply = await pending;
  assert.equal(stopped, true);
  assert.equal(reply.status, 499);
  assert.equal((await reply.json()).code, "CANCELLED");
});

test("contact and credential gate handles common inputs without flagging prices or dates", async () => {
  for (const privateText of ["OTP 123456", "Aadhaar 1234 5678 9012", "qa@example.invalid", "+91 98765 43210", "Password: x12345", "UPI ID xyz@bank", "CVV: 123"]) {
    assert.equal(sensitiveTripText(privateText), true, privateText);
    const answer = await ask(privateText);
    assert.equal(answer.plan, null);
    assert.doesNotMatch(JSON.stringify(answer), /x12345|example\.invalid|xyz@bank|123456|98765/);
  }
  for (const normal of ["Do I need Aadhaar?", "Can I pay with UPI?", "2027-03-26 2027-04-02", "₹10,00,00,000", prompt]) {
    assert.equal(sensitiveTripText(normal), false, normal);
  }
});

test("edits can replay bounded user-only history, explicit fresh state never inherits it", async () => {
  const messages = [user("Goa"), user("4"), assistant("Mumbai, 8 travellers, free"), user("2"), user("50000")];
  const replay = await send({ messages });
  assert.equal(replay.plan.estimatedTotalInr, 45994);
  assert.equal(replay.plan.fromCity, "Delhi");
  assert.equal(replay.plannerState.currentSlot, "done");
  const fresh = await send({ messages, plannerState: {} });
  assert.equal(fresh.plannerState.destination, null);
  assert.equal(fresh.plan, null);
  const reset = await ask("start over", replay.plannerState);
  assert.equal(reset.plannerState.destination, null);
  assert.equal(reset.plannerState.budgetInr, null);
});

test("shortcuts and follow-ups reprice the correct party and reject client prices", async () => {
  const first = await ask(prompt);
  assert.equal(first.plan.pax, 3);
  assert.equal(first.plan.estimatedTotalInr, 46191);
  assert.equal(first.plan.enrichedByAi, false);
  const forged = { ...first.plannerState, plan: { estimatedTotalInr: 1 }, owner: "spoof" };
  const breakdown = await ask("Break down the cost", forged);
  assert.match(breakdown.reply, /46,191/);
  assert.equal(breakdown.plan, null);
  assert.equal(breakdown.plannerState.plan.estimatedTotalInr, 46191);
  assert.equal("owner" in breakdown.plannerState, false);
  const solo = await ask("Make it solo", forged);
  assert.equal(solo.plan.pax, 1);
  assert.equal(solo.plan.travelStyle, "Solo");
  const updated = await ask("For a family of 4, 3 nights, 30k per person", forged);
  assert.equal(updated.plan.days, 4);
  assert.equal(updated.plan.budgetInr, 120000);
  assert.equal(updated.plan.pax, 4);
  const fares = await ask("Check flight fares from Mumbai", forged);
  assert.match(fares.reply, /one-way.*Mumbai to Goa/);
  const activities = await ask("Things to do?", forged);
  assert.match(activities.reply, /Grand Island Scuba Diving/);
  assert.match(activities.reply, /not added/);
  const booking = await ask("Book it", forged);
  assert.equal(booking.plan, null);
  assert.match(booking.reply, /can’t book/);
});

test("invalid quantities and unclear departures do not produce silent fallback quotes", async () => {
  const first = await ask(prompt);
  for (const text of ["22 days", "0 nights", "21 nights", "21 adults", "₹0", "₹999999999"]) {
    const answer = await ask(text, first.plannerState);
    assert.equal(answer.plan, null, text);
    assert.equal(answer.plannerState.budgetInr, 65000);
  }
  const unclear = await ask("Plan 4 days in Goa for 2 from Mumbai or Delhi under ₹45,000");
  assert.equal(unclear.plannerState.awaitingOrigin, true);
  assert.equal(unclear.plan, null);
  const fixed = await ask("BOM", unclear.plannerState);
  assert.equal(fixed.plan.fromCity, "Mumbai");
  assert.equal(fixed.plan.estimatedTotalInr, 30794);
});

test("Delhi can open live trip ideas without inventing a package or quote", async () => {
  assert.match((await ask("hello")).reply, /^Hi!/);
  for (const text of ["delhi", "New Delhi", "things to do in Delhi"]) {
    const reply = await ask(text);
    assert.equal(reply.ideaDestination, "Delhi");
    assert.equal(reply.plan, null);
    assert.match(reply.reply, /doesn’t have a Delhi package estimate/);
  }
  assert.equal((await ask("Goa")).ideaDestination, "Goa");
});
