# MaujiTrip Studio | Owner decision log

**Scope:** MaujiTrip only, through 13 December 2026 (IST). **Current application baseline:** `prod3`, `e0f4c49`. For the next coding task, use [the project brief](project_brain.md) and [rules](rules.md). Use this log when a proposed change might undo an earlier choice.

**What wins today:** Work on Studio, not the earlier demo. Keep the travel site in the Studio design language. Guests can plan immediately. Send should return a real answer from Groq on the confirmed Free account or show a clear failure. No paid fallback, extra AI button, sign-in gate for chat, or scripted substitute. Keep sample prices distinct from real offers.

The tables distinguish **explicit selections** from **direct requests** and **implementation choices**. The explanation column describes the practical effect, not an assumed motive. A past release approval applies only to its named change. It is not permission for a new deployment, live prompt, provider, credential change or charge.

## 1. Choices made when alternatives were offered

Choices and the alternatives actually offered are paraphrased below. Read the last column before reproducing a historical design.

| ID · date (IST) | Selected | Other option(s) | What the decision meant and what changed later |
|---|---|---|---|
| D01 · 12 Dec | **Revise before implementation** | Build the original preview | Revisit the proposed signed-in, opt-in chat before implementing it. This was not a rejection of live AI. |
| D02 · 12 Dec | **Reduce sign-in and consent friction** | Redesign chat appearance; change reply behavior | The owner also requested a visual refresh immediately afterward. Both concerns were in scope. A later request explicitly changed the answer engine too. |
| D03 · 12 Dec | **Build the revised preview** | Continue design review | Approved a guest-first preview with an “Enable free AI” step. The owner's next instructions removed the extra step and asked for live responses by default. **Do not restore the enable prompt.** |
| D04 · 12 Dec | **Test a private deployment** | Local testing only | The next instruction specified the existing site, not a separate deployment. This referred to the earlier demo. Later the owner deliberately requested a **new Studio site for the redesign**, not a new site every time the planner changes. |
| D05 · 12 Dec | **Release and verify live** | Preview only | Approved the live-only OpenRouter rebuild on the existing Studio site and push to `prod3`. Newly submitted content and recent eligible turns, not automatic migration of old history. **Provider superseded**, interaction principle retained. Commit `67ad086`. |
| D06 · 12 Dec | **Release and verify live** | Withhold release | After rate issues, approved APInex's free DeepSeek model and one synthetic test. No paid alternative or automatic forwarding of old OpenRouter chats. **Provider superseded.** Commit `f7cb879`. |
| D07 · 12 Dec | **Prepare a smaller greeting request** | Leave the planner unchanged | Isolate whether a short greeting failed because the planner was requesting a large completion. Preparation was separate from permission to publish. |
| D08 · 12 Dec | **Release and verify live** | Withhold release | Approved a 64-token first-greeting test, not a 64-token cap on itineraries. APInex still returned HTTP 402. The specific provider-side cause was not proven. **Historical experiment**, commit `3d7a278`. |
| D09 · 13 Dec | **Confirm Free and release for testing** | Withhold release | Approved Groq on Free, push to `prod3`, update the same Studio site and one short test. Commit `e0f4c49`. The first test stopped at Studio’s daily cap before reaching Groq. After the daily reset the owner reported it working. The duplicate test was skipped to save quota. This is user confirmation, not independent verification of every itinerary or a permanent billing guarantee. |

## 2. Direct requests that set the product direction

| ID · date (IST) | Direction | Consequence for the next agent |
|---|---|---|
| D10 · 12 Dec, early demo | Run it locally first, audit the original travel experience, then put the demo online. Remove sparkles and address slow loading and unresponsive controls. | Treat a visible button as unfinished until it works from a traveller's entry point. The custom domain request was followed by acceptance of a hosted demo name; do not claim domain ownership. |
| D11 · 12 Dec | Add demo username/password access, a backend and structured catalogue data rather than embedded page copy. | Preserve the distinction between account data and catalogue data. Studio reads a reviewed frozen catalogue, not live inventory. The earlier database-backed demo does not prove Studio reads listings from D1. Production identity and supplier integrations are separate decisions. See [data boundaries](05-DATA-AND-ACCOUNTS.md). |
| D12 · 12 Dec | Use the owner's workflow kit and a ChatGPT-like interface. After repeated questions and an extra AI panel, rebuild chat to feel like a single natural conversation. | A traveller asks for a trip, not for a provider or model. Preserve context, understand Delhi as a destination when intended and accept Bali for 15 days, three friends, no budget cap. A model failure must not become a scripted answer. See [planner checks](03-PLANNER.md). |
| D13 · 12 Dec | Upload the earlier source and backend separately to `prod2`; a pull request was acceptable. Then put the full redesign on `prod3` as a new Studio site. | `prod3` is the current target. The older branch, original demo and default branch are not interchangeable. A docs push is not a site release. |
| D14 · 12 Dec | Move from the earlier official-site resemblance goal to a Voyara-inspired redesign, using the owner's recording and the workflow's clone-design process. Final logo to follow. | Follow the [recording measurements](../redesign/VIDEO-MOTION.md) for hierarchy, text entrances and menu behavior. Keep the current mark provisional. The video does not establish a login transition or prove exact visual parity. |
| D15 · 12 Dec | Recheck slow text reveals on scroll, save reusable design guidance and extend the brand to hotels, flights, buses, activities and the AI planner. | Preserve the brand across pages while keeping service-specific controls. The implementation uses native scroll plus staged text reveals, not scroll hijacking. See [design](design.md) and the [service patterns](../redesign/SERVICE-PAGES.md). |
| D16 · 12–13 Dec | All planner replies should use real, free AI. Investigate failed providers, switch to Groq and respect the owner's 8,000 tokens/minute and 30 requests/minute ceilings. | Maintain the live-only path, no automatic paid or scripted fallback. Separate provider limits from Studio's own daily and rolling budgets. See [Groq operations](04-GROQ-OPERATIONS.md). |
| D17 · 13 Dec | Let the next agent start without reading the whole codebase. Add seven durable reference files to the ten starter guides and push the docs to `prod3`. | Maintain the [index](index.md), project brief, change impacts, decision history and [bug record](bugsfixed.md) together. The instruction covers documentation, not application changes or deployment. |

## 3. Implementation choices, not new owner instructions

- The [Groq adapter](../../lib/ai/groq-transport.ts) pins `openai/gpt-oss-120b`. The [reservation logic](../../lib/server/live-ideas-quota.ts) keeps headroom at 7,000 estimated tokens and 24 starts in 65 seconds, with separate daily caps. The owner asked for free use under the limit; this does not make all those constants immutable or guarantee what other apps use.
- The [Studio handler](../../app/api/ai/planner-live/route.ts) accepts bounded, eligible chat context, including guest turns. The [old preview brief](../specs/DECISIONS.md) used signed-in, topic-only advice. Do not use that earlier data-sharing description for Groq.
- The [production checklist](production.md) contains proposed work. An item there does not authorize charging travellers, buying a domain, adding a provider, activating booking or changing privacy terms.

**How to keep this current:** Append the date, decision ID, specific scope, actual choice and any real alternatives, reason if stated, operational effect, evidence and the ID it replaces. Correct the current summary when a later decision wins. If the owner has not chosen, label it **open** rather than inventing a default. Keep private messages, credentials, internal logs and account data out of this file.
