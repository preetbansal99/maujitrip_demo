// node --import tsx --test scripts/qa/chat-evidence.mjs
// The actual pinned server-side public catalogue. Never contact the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { chatEvidence, eligibleSnapshot } from "../../lib/ai/chat-evidence.ts";

const data = readFileSync(new URL("../../lib/server/catalog-frozen.json", import.meta.url));
const catalog = JSON.parse(data);
const review = JSON.parse(readFileSync(new URL("../../docs/research/catalogue-refresh-2026-12-12.json", import.meta.url)));
const ask = (text, previousUser) => chatEvidence(text, { previousUser });
const hrefs = result => result.sources.map(s => s.href);
globalThis.fetch = async () => assert.fail("No network access during public catalogue lookup");

test("reviewed edition matches the imported snapshot; only active, dated evidence is eligible", () => {
  assert.equal(createHash("sha256").update(data).digest("hex"), review.edition);
  const now = Date.parse("2026-12-12T02:00:00Z");
  const row = {capturedAt: catalog.capturedAt};
  assert.equal(eligibleSnapshot(row, now), true);
  for (const extra of [
    {is_active:false}, {capturedAt:""}, {capturedAt:"2026-12-13"}, {supersededAt:"2026-12-09"},
    {effective_date:"not a date"}, {effective_date:"2026-12-14"},
  ]) assert.equal(eligibleSnapshot({...row, ...extra}, now), false);
});

test("every named verified package links to itself with a human-readable date, never a model URL", async () => {
  const packages = catalog.rows.filter(r => r.kind === "packages" && r.status === "detail_verified");
  assert.equal(packages.length, 16);
  for (const item of packages) {
    const result = await ask("How many days is " + item.title + "? See https://example.invalid/.");
    assert.deepEqual(hrefs(result), ["/holidays/" + item.slug]);
    assert.ok(result.reply.includes(item.title));
    assert.ok(result.reply.includes(item.days + " days"));
    assert.match(result.sources[0].label, /12 Dec 2026/);
    assert.doesNotMatch(JSON.stringify(result), /example\.invalid/);
  }
});

test("G01 → G02 re-read the separate two-adult amount rather than doubling a headline", async () => {
  const question = "How many nights is Manali Honeymoon Special?";
  const result = await ask(question);
  assert.match(result.reply, /5 days, 4 nights/);
  const price = await ask("How much is it for two?", question);
  assert.deepEqual(hrefs(price), ["/holidays/manali-honeymoon-special"]);
  assert.match(price.reply, /24,999 per person.*52,498 including GST/);
  assert.match(price.reply, /12 Dec 2026.*[Nn]ot a live quote/);
  assert.doesNotMatch(price.reply, /49,998/);
  assert.equal(await ask("How much is it for two?", "hello"), null);
  assert.equal(await ask("How much is it for Bali?", question), null);
});

test("inclusions and exceptions rely on the selected record, not badges or default package cards", async () => {
  const goa = await ask("What's included in Goa Family Getaway?");
  assert.match(goa.reply, /Breakfast daily/);
  assert.match(goa.reply, /Not included: Flights and rail tickets/);
  assert.deepEqual(hrefs(goa), ["/holidays/goa-family-getaway"]);
  const conflict = await ask("What is the price of Kerala Tour: Misty Hills to Serene Backwaters?");
  assert.match(conflict.reply, /conflicts on GST/);
  assert.doesNotMatch(conflict.reply, /₹/);
});

test("G03/G04: refuse a personal decision and cite conflicting timelines without promising a date", async () => {
  const personal = await ask("Is my flight fully refundable?");
  assert.deepEqual(hrefs(personal), ["/cancellation-refund#cancellation-charges"]);
  assert.match(personal.reply, /can’t confirm/i);
  const refund = await ask("When is a cancelled flight refunded?");
  assert.match(refund.reply, /different refund timelines/);
  assert.deepEqual(hrefs(refund), ["/cancellation-refund#supplier-and-bank-processing", "/#faq-heading", "/flights"]);
  assert.doesNotMatch(refund.reply, /\d/);
  const bus = await ask("What is the cancellation policy for bus tickets?");
  assert.match(bus.reply, /bus.*operator/i);
  assert.deepEqual(hrefs(bus), ["/cancellation-refund#bus-changes-and-cancellations"]);
});

test("G05: Delhi is supported for planning, not silently substituted into a holiday package", async () => {
  assert.equal(await ask("Delhi"), null);
  const absent = await ask("What packages do you have in New Delhi?");
  assert.match(absent.reply, /no Delhi holiday package/);
  assert.deepEqual(hrefs(absent), ["/holidays"]);
  const route = await ask("Flights to Goa from Delhi");
  assert.deepEqual(hrefs(route), ["/flights?from=DEL&to=GOI"]);
  assert.match(route.reply, /route only/);
  assert.doesNotMatch(route.reply, /₹/);
  assert.deepEqual(hrefs(await ask("Goa to Delhi flights")), ["/contact"]);
  assert.deepEqual(hrefs(await ask("Bus from Delhi to Jaipur")), ["/bus?from=Delhi&to=Jaipur"]);
  assert.deepEqual(hrefs(await ask("Are hotels available in Goa tonight?")), ["/contact"]);
  assert.deepEqual(hrefs(await ask("Which activities are available in Goa?")), ["/contact"]);
});

test("leave pricing simulations, advice, personalized actions and prompts to other handlers", async () => {
  for (const text of ["hello", "What should I pack?", "Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000",
    "Break down the cost", "Compare hotels", "Show cheaper options", "What is included in this package?",
    "Check flight fares from Mumbai", "Cancel my flight", "Refund my ticket", "Book it"]) {
    assert.equal(await ask(text), null, text);
  }
});
