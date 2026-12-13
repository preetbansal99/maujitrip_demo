# Trip planner · Studio handoff

**Groq live planner shipped on Studio and is the `prod3` provider.** Open `/planner` from **Plan my trip**
in the menu or **Trip planner** in the footer. This is a MaujiTrip tool, not
a page in the reference recording. Match the [Studio brand](../../project_design_brain.md)
without adopting the editorial homepage's loading sequence for a working form.

## What the traveller should see

| Surface | Local implementation and checks |
| --- | --- |
| Start | `app/planner/PlannerConversation.tsx`, `TripComposer.tsx`, `planner-studio-layout.css`: one heading, an immediately usable composer and local landscape fading into warm paper. Reuse the Studio display and body faces. Don't put a second global header over the workspace or make someone choose a model. |
| Conversation | Drop the welcome scene on the first turn. Keep the destination, known days, party and budget in context. Keep Send/Stop reachable and the transcript scrollable with the keyboard open. A late reply must not replace a newer thread. |
| Reply | `TripReply.tsx` and `trip-reply.css`, imported by `page.tsx`: separate itinerary, estimate, relevant source links and plain-text advice. A sample total is not a live price. A contact link is a draft, not a submitted enquiry. Keep copy and read aloud usable. Offer retry only for a recoverable failure. |
| History | `TripSidebar.tsx`, `TravellerMemory.tsx` and `planner-studio-access.css`: searchable browser chats are not account-saved trips. Show a shared-browser warning or a storage failure, confirm deletion, and return focus after dismissing a dialog. Preference notes require an explicit save. Guests can still plan. |
| Arrival from a service | Flight, hotel, bus and activity links can supply one recognized `?destination=` as an **editable draft**. Never auto-send on load. The catalogue draft list is not the set of places with a quote or AI advice. |

**Motion:** Only the empty state gets a landscape. The local lake image
settles from 1.045× over 1.32 s. The heading rises 14px and fades over
617 ms after 317 ms, followed by the supporting line (397 ms / 500 ms).
These are CSS settings adapted to the planner, not measured frame parity.
The composer stays interactive. Keep native scrolling, skip the entrance
with reduced motion and make room for the on-screen keyboard before artwork.

**Service handoff:** `lib/ai/service-outline.ts` recognizes reviewed places
such as Hyderabad and preserves the exact city in a service draft. Don't
turn Abu Dhabi into Dubai or Mumbai into a statewide package. The old
local outline, sample estimator and price cards belong to the legacy demo.
They must not replace a missing model answer in Studio.

## Kit and contract

The refreshed `preetbansal99/my-workflow` revision `3653fb5e` has the same
`chatbot/` tree (`54c41cc1`) as the original `b36483f8` review. Read the
core loop, minimal-change and safety rules plus the TypeScript and evaluation
overlays alongside [the approved decisions](../specs/DECISIONS.md). Those
decisions supersede the sign-in and model-selection interstitials in earlier
review drafts. The [older QA report](PLANNER-QA.md) describes an earlier
preview, not proof of a Groq reply. The separate `/api/ai/chat` route,
`chat-gateway.ts`, signed-in tips and OpenRouter adapter belong to the
legacy demo and its regression tests. They are not Studio fallbacks.

## Studio provider contract · Groq

1. **Configuration.** Set the production Sites binding named exactly
   `groq-apikey` to **Secret**. The Worker reads `env["groq-apikey"]`, never
   a public client variable. Do not put a key in chat, Git, screenshots,
   logs or build arguments. Groq's SDK examples use `GROQ_API_KEY`; that
   is not this project's binding name.
2. **Cost boundary.** Confirm the organization owning the key is on
   **Free** before enabling the endpoint or sending a test. Keep it there.
   The [model ID](https://console.groq.com/docs/model/openai/gpt-oss-120b)
   does not lock the key to the Free plan. An [upgrade to Developer](https://console.groq.com/docs/billing-faqs)
   makes usage billable without any code change. The app cannot establish
   the billing plan from the secret name. No paid fallback, automatic
   model switch, alternate provider, upgrade or top-up.
3. **Send.** The visible notice names Groq. On deliberate Send, Retry or
   Regenerate, `chat-store.ts` sends one POST to `/api/ai/planner-live` with
   `X-Planner-Contract: groq-v1`. Reject stale clients before using quota.
   Page load, service drafts, signing in and opening history never send a
   prompt. Only the new message and bounded, complete `studio-groq-v1`
   exchanges from this chat are eligible. Old APInex, OpenRouter and
   scripted messages remain local. Never forward or retry them.
4. **Data flow.** Screen common secrets and contact details; this is not
   comprehensive PII detection. Do not attach account data, saved notes or
   preferences. Bounded public catalogue hints are reference data, not live
   offers. [Groq's data policy](https://console.groq.com/docs/your-data)
   distinguishes usage metadata from inference content. Standard inference
   content is not retained by default, but exceptions include troubleshooting
   and suspected abuse. Do not promise zero retention.
5. **Generation.** The server uses the [OpenAI-compatible Groq endpoint](https://console.groq.com/docs/openai)
   `POST https://api.groq.com/openai/v1/chat/completions`, Bearer auth and
   `openai/gpt-oss-120b` only. A standalone first greeting can use a smaller
   prompt; follow-ups and place names keep the planning instructions. No
   redirects, tools or automatic retries. Display only validated final text.
   Do not treat errors, model reasoning or sample prices as answers. Generated
   text cannot authorize a quote, booking, account change or payment.

### Distinguishing a local block from a provider rejection

- **Studio** reserves a D1 slot before calling the provider. Check
  `lib/server/live-ideas-quota.ts` for the active limits. The original
  Studio policy counts attempts, including failures: 12 per account or guest
  bucket and 40 across the demo per UTC day (reset 05:30 IST). A new key
  does not reset those counters. Duplicate request IDs cannot cause a
  second dispatch. Do not clear production counters to run a smoke test.
- **Studio's Groq minute guard** reserves at most 24 requests and 7,000
  estimated tokens across all Studio users in a rolling 65-second window.
  Input uses a conservative UTF-8/framing estimate capped at 2,200;
  clip only whole older message pairs and never silently truncate the
  latest prompt. Output (including reasoning) is limited to 192 tokens
  for a first greeting and 768 for planning. The minute gate and the daily
  reservation are atomic; a local minute rejection doesn't consume a daily
  slot. Apply migration 0005 before serving the new route.
- **Groq** applies [organization-wide limits](https://console.groq.com/docs/rate-limits).
  For GPT-OSS 120B its summary lists 30 requests/minute, 1,000 requests/day,
  8,000 tokens/minute and 200,000 tokens/day. These are not a guarantee:
  check the organization's Limits page. Any one limit can stop a request.
  Studio cannot count other apps' usage of that organization; a dedicated
  Free organization is best for isolating the demo.
  A provider 429 is not proof Studio's daily allowance ran out.
- **Diagnostics:** correlate the app response with the matching server
  event. A missing or rejected credential, provider limit, timeout and
  invalid output are not successful assistant messages. Never log headers,
  user text, raw upstream bodies or keys. Do not auto-replay a failed turn.

## Verification and release gate

See the [current QA handover](../agent-handover/07-QA.md) for the later offline checks and remaining runtime verification. The owner reported a reply after the Studio quota reset; the separate automated live test was skipped. This does not certify all prompt scenarios.

From the checkout with installed dependencies, Node 24 and Bash:

```sh
node --import tsx --test scripts/qa/{account-session,chat-contract,chat-evidence,main-chat,planner-chat,planner-optional-budget,planner-deep-link,planner-studio-flow,studio-planner,studio-live-llm,openrouter-free,live-ideas,live-ideas-quota}.mjs
```

**Historical results from the earlier preview, 12 December 2026 (not Groq validation):**

- 93/93 offline checks passed with the command above. The tests exercise
  server rendering and the real chat handler with in-memory SQLite and an
  intercepted provider. They do not test production data or live AI.
- A separate local sweep of all **101** reviewed service drafts found
  **76** unpriced places, **24** entries routed to the sample estimator
  (including three equivalent longer place names) and **1** advisory
  context, Delhi. Each of the 76 kept its place and friends group through
  “4 days” → “3 friends” → “Show itinerary” → “What should I pack?” →
  “Actually 7 days”, without a provider intent or a priced plan.
- Browser preview: the scenic start rendered in Chrome. At 1363×936, the
  Bali exchange below, regenerate, reload and “no budget cap” retained one
  15-day outline with no quote. The initial Hinglish message opened Delhi.
  Enter/Escape restored focus after the trip dialog and mobile drawer.
  375×750 and 768×750 responsive frames had no horizontal overflow. Checks
  covered 44px touch targets, empty and filtered history, arrow navigation,
  guest preferences, delete/cancel and desktop collapse/expand focus return.
- “Jump to latest” initially moved the outer frame 242px on desktop and
  124px on phone. After the containment fix, Home → Jump to latest scrolled
  the transcript without moving the outer frame at all three widths.

Exercise these scenarios offline first. Live prompts require approval; use
only the agreed synthetic message(s), not a real traveller’s history:

1. `/planner?destination=Bali` stays editable and unsent. Send “i wanna to
   bali buddy” → “can we do 15 days” → “3 Adults (Friends)” → “no limit”.
   Expect 15 days, no repeated budget prompt, no stale five-day card and
   no invented quote. Repeat with “no budget cap”, reload and retry.
2. “mujhe delhi ghumne jana hai” keeps Delhi as the visit. “What should I
   pack?” stays in context. Separately test leaving Delhi for Goa. A Goa
   sample estimate should distinguish per-person and total amounts.
3. Test an empty search, unavailable history, interrupted Send and a cancelled
   delete. Verify Enter, Shift+Enter, Escape, focus return, drawer and
   reduced motion at phone, tablet and desktop widths. Check actual keyboard
   reach on a device separately from desktop emulation.

**Release gate.** Offline tests and a successful build do not verify the
deployed key, billing tier or model. Review the new provider disclosure and
test blocked stale clients, prior history, rate limits and credential failures
offline. For an approved live check, use a fresh Studio chat and confirm both
a visible reply and a matching validated-reply server event. A greeting alone
does not verify a full itinerary. Do not claim streaming, physical-device
testing or production readiness from that result. Before Git staging,
commit, push or deployment, present the diff and verification results and
obtain explicit approval. Keep the existing Site audience, credentials and
database unchanged.
