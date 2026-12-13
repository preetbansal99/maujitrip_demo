# Bug register · MaujiTrip Studio

**Reviewed 13 Dec 2026 against `prod3` at `e0f4c49`.** Reports below include the earlier demo, its redesign and Studio. **Legacy** means evidence from a previous planner, not a guarantee about a generated reply today. **Preview** means an observed test build; **offline** tests use fixtures or a simulated provider. No known cause is invented to close a report.

**Current triage:** For missing replies start with MT-01–04. For repeated questions see MT-05–08. For navigation, design and browser reports see MT-09–13. For catalogue drift see MT-14. Run [QA](07-QA.md) before changing code. Never replay a customer's conversation or spend live quota for regression testing without approval.

## Live replies and availability

### MT-01 · Send returned scripted questions; a second button asked the model

- **Report:** Chat looked like AI, but an extra topic picker and “Ask the free model” were needed even after choosing a destination.
- **Why:** The normal handler ran a local interview. Only a separate advice path could use an external model. Testing configuration and a mock response missed the actual customer path.
- **Change:** One guest-accessible composer. [Chat store](../../app/planner/chat-store.ts) sends eligible turns to [planner-live](../../app/api/ai/planner-live/route.ts). Only a validated Groq completion becomes a reply. No local substitute when the provider fails. Earlier provider messages are readable, never silently resubmitted.
- **Evidence:** The owner confirmed replies after the Groq rollout and daily reset. [Offline integration](../../scripts/qa/studio-live-llm.mjs) checks provider text, cancellation, stale clients and error handling. That does not certify live itinerary quality.

### MT-02 · First live Studio release reached an AI request limit

**Historical provider failure.** An approved test of the OpenRouter free route returned upstream HTTP 429. The precise exhausted upstream allowance was not established. The release was replaced, not repaired by increasing quota. Don't reactivate the legacy adapter. Test a mocked 429: show a failure, not an assistant answer or paid retry.

### MT-03 · “Hello buddy” failed despite visible APInex allowance

**Historical provider failure.** The provider returned HTTP 402, not a Studio daily rejection. The earlier 2,400-token output reservation was a hypothesis; a compact 64-token greeting still failed. Account-level cause remains unconfirmed. The current [transport](../../lib/ai/groq-transport.ts) uses Groq only. Test 402 offline: no paid route, invented reply or repeated automatic request. The old 64-token setting is not today's Groq cap.

### MT-04 · Repeated 429 after switching providers

- **Why:** Studio had counted 12 attempts in one visitor bucket, including failed calls. The 40-attempt site limit had not been reached. The affected requests stopped **before** provider dispatch. Changing credentials did not reset the shared quota.
- **Change:** [Reservation logic](../../lib/server/live-ideas-quota.ts) distinguishes daily exhaustion from the rolling minute guard. [Conversation UI](../../app/planner/PlannerConversation.tsx) explains the daily reset and suppresses an ineffective Retry. Studio limits are intentional, not outages.
- **Evidence:** A pre-reset Groq test stopped locally. The owner reported success after reset. [Quota regressions](../../scripts/qa/live-ideas-quota.mjs) check duplicate IDs, rollover and concurrent admissions. Check [operations](04-GROQ-OPERATIONS.md) before attributing a future 429 to the provider.

## Trip context and planner usability

### MT-05 · Delhi was ignored or forgotten

**Legacy browser fix; current routing tested offline.** “hello” → “Delhi” and “mujhe delhi ghumne jana hai” could trigger another destination prompt. The old flow confused a place with no package estimate with a missing destination and did not consistently carry a visit into follow-ups. [Legacy turn logic](../../lib/ai/chat-turn.ts) retained the visit separately from the departure city. The old demo remembered Delhi for a packing question. For Studio, check [recent conversation context](../../lib/ai/live-chat-context.ts), not the old parser. Test visiting Delhi vs leaving Delhi for Goa; a missing fare must not erase a city.

### MT-06 · Bali, 15 days, three friends, “no limit” kept asking for a number

**Legacy live fix; not a live Groq transcript.** Budget was mandatory in the interview, and a five-day package was irrelevant to the requested duration. [Flexible budget handling](../../lib/planner/budget.ts) and the [unpriced itinerary](../../lib/planner/open-itinerary.ts) retain the trip without fabricating a quote. The previous demo was replayed through “no limit” → “no budget cap”: 15 days, no repeated question, no five-day card. [Regression cases](../../scripts/qa/planner-optional-budget.mjs) cover reload, corrections and starting another trip. On Studio verify context and generated content separately.

### MT-07 · Group-size loop looked like a crash

**Preview fix.** Entering “56” then “why you asking that” kept the older interview on the traveller question. The sample estimator supported up to 20; the error did not explain that boundary. The revised legacy path explains the limit and offers a draft enquiry. [Flow tests](../../scripts/qa/planner-studio-flow.mjs) and a browser replay covered the reported sequence. Do not impose the estimator limit on every general AI travel question. A separate browser crash report remains MT-13.

### MT-08 · Incorrect initial budgets, duplicate plans and lost history

**Legacy fixes plus offline coverage.** The first demo had wrong card starting budgets and follow-ups could repeat a full itinerary. The exact original budget calculation fault was not recorded. Separate QA identified retry-as-new-turn, restoring the wrong thread and incomplete old cards. The revised handling keeps one turn on replay, restores the selected chat and filters invalid old records. [Regression suite](../../scripts/qa/planner-chat.mjs): compare a typed trip with equivalent guided answers under the same origin, ask for hotels, reload and interrupt. Expect consistent sample totals, no duplicate quote or wrong-thread answer. Legacy prices are not model output.

## Navigation, design and browser

### MT-09 · Slow initial load and buttons appearing dead

**Earlier demo: mitigated, not a current performance certification.** A direct flight URL worked while the background navigation request was rejected. This was a likely cause, not proof for every control. Direct page links replaced dependence on that request and costly search-panel blur was removed. Preview navigation and flight search passed; live pages loaded but a filtered search check was blocked. A roughly three-second initial load was still observed then. Recheck cold start and first tap on the current Studio build, along with [local route checks](../../scripts/qa/premium-routes.mjs). Don't treat server-rendered markup as a click test.

### MT-10 · “Slow scroll” text missing

**Studio browser checked.** Opening animations alone did not reproduce delayed section copy. [One-shot reveals](../../components/StudioScrollReveal.tsx) now animate groups on viewport entry, leaving scroll native. In Chrome, headings and supporting text settled after scrolling stopped; scrolling back didn't replay them. Check keyboard, reduced motion and anchor entry. [Timing evidence](../redesign/SCROLL-REVEALS.md) is not a claim of pixel-identical motion.

### MT-11 · Missing redesign on four services; bus link lost the city

**Studio shipped; handoff regression covered offline.** Hotels, flights, buses and activities needed their own searches inside the [shared Studio layout](../../components/studio-services/ServicePage.tsx). A bus-to-planner handoff could arrive blank because the planner's accepted destinations were narrower than service coverage. Use the [reviewed draft list](../../app/planner/catalogue-draft-places.ts), independent of quote availability. Test a Hyderabad draft, unknown and conflicting values: only the valid place should prefill, always editable and unsent. See [UI cases](../../scripts/qa/studio-planner.mjs) and [service cases](../../scripts/qa/studio-services.mjs).

### MT-12 · Jump to latest moved the page

**Preview fix.** Scrolling escaped the transcript, moving the outer frame by 242px on desktop and 124px on the phone-width preview. The handler now scrolls the log itself. [Preview record](../redesign/PLANNER-STUDIO.md): no outer movement at the three tested widths. Recheck with a long reply, reduced motion and an actual mobile keyboard.

### MT-13 · Browser crash and route-sweep limits

**Open verification, not proven product failures.** A development tab with four test frames crashed; the two-frame planner check succeeded. No repeatable full-browser cause was established. Reproduce in one clean tab first and record route, viewport, actions, memory and sanitized console errors. A separate local HTTP sweep was blocked by Wrangler startup, not a failed response from every route. See [preview evidence](../redesign/PLANNER-QA.md) and [current QA](07-QA.md) for the distinction.

### MT-14 · Display and reviewed catalogue are from different captures

**Open, reproduced in the 13 Dec handover audit; not a customer report.** Run `node scripts/catalog/check-pin.mjs`. The [pin check](../../scripts/catalog/check-pin.mjs) fails comparing capture timestamps: the served snapshot has 190 item rows, the earlier offline reviewed tables have 131. This check is separate from the 134 passing offline checks. It does not prove the public page is unavailable. Reconcile both artifacts against one reviewed source and verify counts, prices, details, itinerary days and routes before replacing anything. Do not simply edit the timestamps, delete the assertion or overwrite the larger edition with the earlier pin.

## Keep the register useful

For each new incident append a stable ID, date, affected version, minimal synthetic reproduction, expected/actual behavior, confirmed cause or explicit unknown, changed files, regression check, and where the fix was verified. Update the existing row when a fix is released. Record unresolved follow-up in [next actions](08-FIX-NEXT.md); never paste tokens, private transcripts, request bodies or account identifiers.
