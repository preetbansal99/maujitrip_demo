# Trip planner · Studio handoff

**Local preview on `prod3`, not a release.** Open `/planner` from **Plan my trip**
in the menu or **Trip planner** in the footer. This is a MaujiTrip tool, not
a page in the reference recording. Match the [Studio brand](../../project_design_brain.md)
without adopting the editorial homepage's loading sequence for a working form.

## What the traveller should see

| Surface | Local implementation and checks |
| --- | --- |
| Start | `app/planner/PlannerConversation.tsx`, `TripComposer.tsx`, `planner-studio-layout.css`: one heading, an immediately usable composer and local landscape fading into warm paper. Reuse the Studio display and body faces. Don't put a second global header over the workspace or make someone choose a model. |
| Conversation | Drop the welcome scene on the first turn. Keep the destination, known days, party and budget in context. Keep Send/Stop reachable and the transcript scrollable with the keyboard open. A late reply must not replace a newer thread. |
| Reply | `TripReply.tsx` and `trip-reply.css`, imported by `page.tsx`: separate itinerary, estimate, relevant source links and plain-text advice. A sample total is not a live price. A contact link is a draft, not a submitted enquiry. Keep copy, read aloud and manual retry usable. |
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
turn Abu Dhabi into Dubai or Mumbai into a statewide package. The separate
`outlineDestination` in `lib/ai/idea-destination.ts` is checked in the
browser notebook and the turn handler. `lib/planner/open-itinerary.ts`
supplies a general, unpriced schedule after days and party size. It is not
local inventory, a saved quote or a new model destination. Keep this
distinct from a traveller explicitly choosing “No budget cap”.

## Kit and contract

The refreshed `preetbansal99/my-workflow` revision `3653fb5e` has the same
`chatbot/` tree (`54c41cc1`) as the original `b36483f8` review. Read the
core loop, minimal-change and safety rules plus the TypeScript and evaluation
overlays alongside [the approved decisions](../specs/DECISIONS.md). Those
decisions supersede the sign-in and model-selection interstitials in earlier
review drafts. This slice extends that approved preview, not its provider
scope or enterprise architecture. The [older QA report](PLANNER-QA.md)
is historical evidence, not a pass for this revision.

- `chat-store.ts` → `POST /api/ai/chat` → `chat-turn.ts` and `chat-evidence.ts`.
  The app resolves catalogue evidence, prices and eligibility. Restored browser
  data is untrusted. An editable draft, signing in or reopening history must
  never start an upstream request.
- The notice by Send describes the **only** travel data allowed to the provider:
  canonical place and fixed topic, not the message, history, budget or profile.
  Only a deliberate eligible turn with exact origin and a verified demo
  session may call `chat-gateway.ts`. A host identity alone is insufficient.
- Keep the server-only `openrouter/free` adapter, zero price ceilings, no
  redirects, paid fallback or automatic retries. D1 reserves a request once
  (5 attempts per account, 40 per site per UTC day). Guest, missing key,
  limit, timeout and rejected output must preserve useful local guidance.
  Never label a local answer as live AI.

## Live-only rebuild (candidate)

The redesigned Studio composer uses `/api/ai/planner-live` for every new
reply, including Regenerate. It does not call the old scripted interview or
turn errors into bot messages. The legacy API remains for the old demo and
its regression coverage, not as a fallback for Studio.

- The browser shows the data-use notice before Send. The transient request
  contains the current travel message and bounded recent APINex exchanges,
  not replies saved under OpenRouter, scripted exchanges, account details or
  saved preferences. Cached clients without the current provider contract are
  rejected before charging quota or forwarding data. No
  model call on page load or history restore. Common contact and secret
  patterns are screened; this is not comprehensive PII detection.
- The server reads only the Sites secret `apinex` for Studio and calls only
  [`free/deepseek-v4.1-flash`](https://apinex.bond/models/free-deepseek-v4-1-flash)
  at APINex’s pinned chat endpoint. Do not add any paid fallback or top-up.
  The free service has capacity limits; an unavailable response is an app
  status with explicit retry, never a paid model or scripted assistant reply.
- A first-turn greeting uses a small prompt and a 64-token output cap to
  reduce the requested allowance. It still uses the same live model. Place
  names, itinerary questions and follow-ups keep the full planner budget.
- Public catalogue examples are reference context only. Generated text
  cannot attach offers, authorize prices, write to accounts, contact a
  supplier or make a booking. Links in model output do not become actions.
- Confirm `apinex` is marked Secret in Sites before publication. Local preview
  and intercepted provider tests do not verify the deployed key or live reply.
  Before release, review the new provider data flow and the privacy disclosure.
  After approval, verify a real response to a synthetic test prompt from the
  existing Studio planner, with the existing Site audience unchanged.

## Verification and release gate

From the checkout with installed dependencies, Node 24 and Bash:

```sh
node --import tsx --test scripts/qa/{account-session,chat-contract,chat-evidence,main-chat,planner-chat,planner-optional-budget,planner-deep-link,planner-studio-flow,studio-planner,studio-live-llm,openrouter-free,live-ideas,live-ideas-quota}.mjs
```

**Observed during integration, 12 December 2026:**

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

Before accepting a change, exercise these paths in the actual UI:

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

**Verification limit:** The original preview had no secret binding. The
Studio deployment now lists the named secret, but no key was copied or
changed in this checkout and no real provider reply has been tested.
Neither streaming latency nor physical-device or production readiness is
certified. A configuration flag is not a signed-in reply; see
[the separate smoke test](../openrouter-operations.md). A visual refresh
doesn't introduce private ingestion, multi-tenant Postgres/RLS, a widget,
voice service or external tool writes. The kit's enterprise evaluation,
telemetry and infrastructure gates are not claimed. Before Git staging,
commit, push or deployment, present the diff and verification results and
obtain explicit approval. Keep the existing Site audience, credentials and
database unchanged.
