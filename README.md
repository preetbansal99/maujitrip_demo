# MaujiTrip Studio · prod3

This branch redesigns the existing MaujiTrip demo. It keeps the pinned travel catalogue and the trip planner, including itineraries without a budget cap. It does not connect to live inventory or support bookings and payments. Listed prices and itinerary estimates are not offers.

## Run locally

Use Node.js 24 and npm from the root of this branch.

```sh
npm run install:ci
npm run build
node scripts/local-db.mjs
npm start
```

Open the local URL printed in the terminal. The database helper runs the checked-in migrations on a fresh **local** D1 database. Do not point it at a remote or existing database. Use the trip planner without signing in, or make a throwaway demo account to test private saved trips. Do not reuse a personal password.

Travel questions are supported locally by default. To enable eligible signed-in live tips on a separate hosted build, set `openrouter-api-key` in the Site's server runtime variables; only the free OpenRouter route is allowed. Do not commit any keys or copy records from another Site.

## Verify

```sh
./node_modules/.bin/tsc --noEmit
node --import tsx --test scripts/qa/{main-chat,chat-contract,planner-chat,chat-evidence,live-ideas,live-ideas-quota,openrouter-free,planner-optional-budget}.mjs
```

Try the Bali example in `/planner`: Bali, 15 days, three friends, no budget cap. Expect an unpriced, 15-day itinerary. See [redesign documentation](docs/redesign/) for reference findings and QA coverage.

The personal preview’s hosting configuration and records are not included in the public branch. A new Sites deployment needs its own project ID and an independent D1 binding named `DB`.
