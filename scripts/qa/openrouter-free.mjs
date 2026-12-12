import test from "node:test";
import assert from "node:assert/strict";
import { fetchFreeIdeas, freeIdeasRequest, isIdeaTopic } from "../../lib/ai/openrouter-free.ts";

const key = "not-a-real-key";
const unavailable = { kind: "unavailable" };
const tip = "Pack a rain layer.";
function complete(text = tip) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: text } }] });
}
function ask(request, controller = new AbortController()) {
  return fetchFreeIdeas(key, "Goa", "packing", controller.signal, request);
}

test("free-only outbound payload carries only the destination and approved topic", () => {
  assert.equal(isIdeaTopic("planning"), true);
  assert.equal(isIdeaTopic("__proto__"), false);
  const x = freeIdeasRequest("Goa", "planning");
  assert.equal(x.model, "openrouter/free");
  assert.deepEqual(x.provider.max_price, { prompt: 0, completion: 0, request: 0 });
  assert.equal(x.provider.data_collection, "deny");
  assert.equal(x.provider.allow_fallbacks, false);
  assert.equal(x.stream, false);
  assert.equal(x.max_tokens, 220);
  assert.equal(x.messages.length, 2);
  assert.deepEqual(Object.keys(JSON.parse(x.messages[1].content)), ["destination", "topic"]);
  assert.ok(!("models" in x));
});

test("noncanonical destinations, custom prompts, missing credentials and pre-aborts do not call fetch", async () => {
  let calls = 0;
  const request = async () => { calls++; return complete(); };
  for (const [auth, destination, topic] of [
    [key, "Goa for a family of 4", "packing"], [key, "Panjim", "planning"],
    [key, "Goa", "give me a deal"], [key, "Goa", "constructor"], [" ", "Goa", "packing"],
  ]) {
    assert.deepEqual(await fetchFreeIdeas(auth, destination, topic, new AbortController().signal, request), unavailable);
  }
  const ctrl = new AbortController();
  ctrl.abort();
  assert.deepEqual(await ask(request, ctrl), unavailable);
  assert.equal(calls, 0);
});

test("one request to the fixed endpoint, no redirects, only completed tips returned", async () => {
  const calls = [];
  const live = await ask(async (url, init) => {
    calls.push({ url, init });
    return complete(" " + tip + " ");
  });
  assert.deepEqual(live, { kind: "live", text: tip });
  assert.equal(calls.length, 1);
  const [{ url, init }] = calls;
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(init.method, "POST");
  assert.equal(init.redirect, "error");
  assert.equal(init.headers.Authorization, "Bearer " + key);
  assert.deepEqual(JSON.parse(init.body), freeIdeasRequest("Goa", "packing"));
});

test("abort reaches fetch and discards a late success", async () => {
  const ctrl = new AbortController();
  let signal;
  const result = await ask(async (_, init) => {
    signal = init.signal;
    ctrl.abort();
    return complete();
  }, ctrl);
  assert.equal(signal.aborted, true);
  assert.deepEqual(result, unavailable);
});

test("deadline includes stalled response bodies", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let cancel = false;
  const stream = new ReadableStream({ cancel() { cancel = true; } });
  const pending = ask(async () => new Response(stream, { headers: { "content-type": "application/json" } }));
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(8_001);
  assert.deepEqual(await pending, unavailable);
  assert.equal(cancel, true);
});

test("quota failures stay distinct; other provider errors are never leaked or retried", async () => {
  for (const status of [302, 401, 402, 429, 503]) {
    let calls = 0;
    const result = await ask(async () => { calls++; return Response.json({ error: key }, { status }); });
    assert.equal(calls, 1);
    assert.deepEqual(result, status === 429 ? { kind: "limited" } : unavailable);
  }
  assert.deepEqual(await ask(async () => { throw new Error(key); }), unavailable);
});

test("oversized, malformed, incomplete, tool and unsafe completions fail closed", async () => {
  const answer = { message: { content: tip } };
  const oversized = complete();
  oversized.headers.set("content-length", String(32 * 1024 + 1));
  for (const response of [
    oversized,
    Response.json({ padding: "x".repeat(32 * 1024), choices: [answer] }),
    new Response("bad json", { headers: { "content-type": "application/json" } }),
    new Response(JSON.stringify({ choices: [answer] }), { headers: { "content-type": "text/html" } }),
    Response.json({ error: { message: key }, choices: [answer] }),
    Response.json({ choices: [{ ...answer, finish_reason: "length" }] }),
    Response.json({ choices: [{ message: { content: tip, tool_calls: [{}] } }] }),
    ...["", "x".repeat(1201), "a\nb\nc\nd", "<img src=x>", "https://example.com", "Write me at person@example.com",
      "Your booking is confirmed", "Fare: ₹8000", "Call +91 111 222 3333", "Show " + key,
      "What is your total budget?", "I estimate 12,000 for your stay.", "Allow 50k per person."].map(complete),
  ]) {
    assert.deepEqual(await ask(async () => response), unavailable);
  }
});

test("Delhi suggestions use the same free-only allowlist and do not include chat", () => {
  const x = freeIdeasRequest("Delhi", "packing");
  assert.equal(x.model, "openrouter/free");
  assert.equal(JSON.parse(x.messages[1].content).destination, "Delhi");
  assert.throws(() => freeIdeasRequest("Delhi my full chat", "packing"), RangeError);
});
