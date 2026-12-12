# MaujiTrip demo · prod2

A separate, runnable snapshot of the travel demo, including the responsive planner, local conversation history, server-side trip estimates, demo accounts, saved itineraries and public travel catalogue. There is **no real booking, live inventory, payment or hosted LLM connection**. Estimates are examples, not quotes.

**Branch scope:** this snapshot uses the app at `app/`, a Vinext build and a Cloudflare Worker. It replaces the earlier `src/app/` application and live-provider routes if merged. Review it as a full app replacement, not a small patch. The branch does not include any deployment, live account, secret or production database.

## Run locally

Use Node.js 24 and npm. Start in a fresh checkout with the root of this branch as your working directory:

```sh
npm run install:ci
npm run build
node scripts/local-db.mjs
npm start
```

Open the local URL printed in your terminal. The database script runs the three schema migrations in order against **new local D1 state only** and records completion. It never sends data to a remote service. Skip it for a database you already initialized. Use a separate new checkout if the schema changes. Stop the server with Ctrl+C. For development with hot reload use `npm run dev` instead of `npm start`.

- **/planner:** try “Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000.” You can follow up to compare hotels. Previous chat threads use this browser's storage.
- **/account:** use a unique throwaway username and password. A demo session allows private trip saves and preferences in the local database. No other accounts or saved trips are bundled.
- **/planner/saved:** review the trips saved to that account.
- **/holidays**, **/hotels**, **/bus**, **/flights:** explore sample trips and search. Public data is pinned, not real-time.

## Reproduce and test

```sh
node scripts/catalog/check-pin.mjs
node scripts/catalog/test-import.mjs
node --import tsx --test scripts/qa/chat-contract.mjs
node scripts/qa/planner-chat.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

With a local server already running, test the route manifest using its actual URL:

```sh
node scripts/qa/premium-routes.mjs http://127.0.0.1:8787
```

See [planner checks](docs/research/planner-chat-qa.md) and [catalogue notes](docs/CATALOG.md) for the detailed test scope.

## Source guide

| Directory | Contents |
| --- | --- |
| `app/`, `components/`, `public/` | Pages, interactive controls, imagery and font licences |
| `app/api/`, `lib/ai/`, `lib/planner/` | Travel APIs, chat turns, itinerary and budget logic |
| `lib/server/` | Demo sessions, owner checks, saved-trip queries and public snapshots |
| `db/`, `drizzle/` | Typed schema, SQL migrations and migration metadata |
| `worker/`, `vite.config.ts` | Worker entry point and local D1 binding |
| `scripts/catalog/`, `scripts/qa/` | Offline validation, catalogue export and tests |

## Hosting boundary

No API key is needed to run the demo. The included hosting manifest declares only a local `DB` binding. The generated Worker configuration uses a placeholder database ID. To deploy separately, provision your own D1 binding, apply migrations to it, and configure your own HTTPS domain and deployment controls. Never commit a real deployment manifest, .env, session cookie or database export.

Demo account sessions work independently of any platform login. By default this build ignores platform identity headers for saved-trip ownership; never trust identity headers from clients. Only behind a trusted gateway that strips and injects those headers may an operator opt in with `TRUST_SITES_GATEWAY=1`. Do not use real traveller or payment information here. Catalogue references, trademarks, photos, and third-party dependencies remain subject to their respective licences.
