# MaujiTrip Studio · prod3

This branch redesigns the existing MaujiTrip demo. It keeps the pinned travel catalogue and the trip planner, including itineraries without a budget cap. It does not connect to live inventory or support bookings and payments. Listed prices and itinerary estimates are not offers.

Start with the [agent handover index](docs/agent-handover/index.md) for the code map, product decisions, bug history and production gaps.

## Run locally

Use Node.js 24 and npm from the root of this branch.

```sh
npm run install:ci
npm run build
node scripts/local-db.mjs
npm start
```

Open the local URL printed in the terminal. The database helper runs the checked-in migrations on a fresh **local** D1 database and leaves an already initialized database alone. Do not point it at a remote or existing database. Use the trip planner without signing in, or make a throwaway demo account to test private saved trips. Do not reuse a personal password.

Studio's normal planner replies require live Groq. Local tests work without a key; a local browser without the binding will show that replies are unavailable, not fall back to a script. For an authorized hosted deployment, configure the server-side Secret `groq-apikey` from a confirmed Free organization. See the [Groq runbook](docs/agent-handover/04-GROQ-OPERATIONS.md). Never commit secret values or copy records from another Site.

## Verify

```sh
./node_modules/.bin/tsc --noEmit
node --import tsx --test scripts/qa/{account-session,chat-contract,chat-evidence,main-chat,planner-chat,planner-optional-budget,planner-deep-link,planner-studio-flow,studio-planner,studio-live-llm,openrouter-free,live-ideas,live-ideas-quota,studio-services}.mjs
```

The automated suite includes legacy compatibility tests, not a second live provider. See [QA and verification limits](docs/agent-handover/07-QA.md) for the separate HTTP sweep and planner regression prompts. See [redesign documentation](docs/redesign/) for reference findings.

The personal preview’s hosting configuration and records are not included in the public branch. A new Sites deployment needs its own project ID and an independent D1 binding named `DB`.
