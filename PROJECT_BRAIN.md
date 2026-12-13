# MaujiTrip · historical chatbot project brief

> This describes the original demo, not current Studio routing. Start with the [current project brain](docs/agent-handover/project_brain.md).

**Review draft, 12 December 2026.** The owner approved a fresh planner-chat implementation following the audit. This document separates the current system from the proposed change. No release is implied. Use with `docs/specs/SoT-ARCH.md` and the ingestion, tools, UX and evaluation specifications.

## Scope

Rebuild the chat path in **MaujiTrip Demo**, at `/planner`. Visitors should be able to ask about a destination, clarify whether they are going there or leaving from there, ask follow-up questions and get help without navigating to a separate AI panel. Keep unrelated travel pages, authentication, saved trips, the existing audience and the free-only budget intact.

- Baseline source: hosted MaujiTrip Demo checkout, commit `a0d00b8a79ffe6a518388e4a8b778ddf875bfccb`, not a separate GitHub app or Drive export.
- Kit reference: `preetbansal99/my-workflow`, revision `b36483f8b312ef153c76cd93a3c2635a650934b4`, `chatbot/core`, TypeScript and evaluation overlays. The kit is a workflow, not a deployed chatbot.
- No existing project brain, specs directory or Graphify graph was present in the app checkout at review. This draft uses the kit templates and actual call sites. Do not copy the kit's entire dependency stack into the app.

## Current system

| Area | Verified baseline |
|---|---|
| Runtime | Node ≥22.13 for tooling, Node 24 for existing QA. Next-style App Router, React 19, TypeScript, Vinext/Vite and Cloudflare Worker via Sites. Tailwind 4 plus planner CSS. |
| UI | `app/planner/page.tsx`, `TripComposer.tsx`, `TripReply.tsx`, `TripSidebar.tsx`, `chat-store.ts`. Browser-local thread history (up to 20 threads); not account-synced. Do not assume local storage is trusted or private on a shared browser. |
| Main chat | `POST /api/ai/chat` calls `lib/ai/chat-turn.ts` and always labels the result `demo-rules`. The regular Send path cannot produce a live model reply. |
| External advice | Separate `LiveTripIdeas.tsx` → `POST /api/ai/live-ideas` → `lib/ai/openrouter-free.ts`. Configuration presence does not prove that a provider responded. There is no verified successful signed-in upstream reply in this baseline. |
| Business data | `lib/server/catalog.ts` reads a frozen public snapshot. `data/inventory` and `lib/planner/engine.ts` drive sample estimates. These are distinct sources. Neither represents live stock, reservations or current fares. |
| Owned data | Cloudflare D1 binding `DB`, schema `db/schema.ts`, migrations `drizzle/0000` through `0003`. Saved plans and preferences use owner-scoped server functions. `/api/ai/tts` prepares read-aloud text; no phone bot. |

### Data boundaries

- `demo_accounts`, `demo_sessions`, `demo_auth_limits`: do not change login or extend sessions as a side effect of chatting. A valid first-party session is required for metered requests.
- `trips`, `preferences`: existing account features only. Saving a plan is explicit; do not persist a raw transcript or silently convert a chat into a profile.
- `catalog_*`: provisioned schema is not evidence that live pages use these tables. Public data currently comes from the reviewed snapshot.
- `live_ideas_quota`: reserve one shared slot atomically before egress. Keep 5 attempts per demo account and 40 across the site per UTC day. No quota reset, paid fallback or provider retry on failure.
- No implied permission to alter existing deployments, secrets, access, unrelated pages, preserved work or applied migrations. Keep secret values out of source, public variables, logs, test fixtures, exports and chat.

## Delivery gates

1. Agree how main Send, citations, data access and consent work. Review the demo differences from the enterprise controls in the architecture note.
2. Build the smallest complete slice at the real entry point. Reuse validated business functions and the free-only boundary rather than rebuilding authentication or inventory. Eliminate the second-action dependency.
3. Run the tests below plus new end-to-end chat cases. Audit the diff and update this brief with measured outcomes. Get the owner's explicit Git/release decision before staging, committing, pushing or changing the live version.
4. Keep the deployed status separate from local QA. Do not claim a working live model until a real signed-in, opted-in turn returns provider output in the main chat.

### Reproducible baseline commands

From the site checkout with locked dependencies installed, run individually. The commands describe checks to perform, not results from this review.

```sh
node --version
git status --short
node_modules/.bin/tsc --noEmit --incremental false
npm run lint
node --import tsx --test scripts/qa/chat-contract.mjs scripts/qa/openrouter-free.mjs
node scripts/qa/live-ideas.mjs
node --experimental-strip-types --test scripts/qa/live-ideas-quota.mjs
node scripts/qa/planner-chat.mjs
npm run build
git diff --check
git diff --stat
```

Use the managed preview for browser tests on desktop and phone widths. Mocked fetch checks, a build and an enabled flag do not measure real provider latency or acceptance. No schema change is required for the baseline tests. If a new table is approved, update the Drizzle schema and append a reviewed migration through `npm run db:generate`; never rewrite applied migrations.

## Preview implementation

The table above documents the original failure at baseline. The isolated preview now moves travel tips to the approved main Send path. See [the latest decisions](docs/specs/DECISIONS.md) for signed-in routing with passive disclosure and no model picker. The legacy POST is retired; its GET only checks configuration. The 0004 migration adds replay protection to the existing quota on the D1 binding. No production data was migrated and no live version was released.
