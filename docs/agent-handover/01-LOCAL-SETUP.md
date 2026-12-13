# Local setup

Use Node 24 and Bash. From a clean checkout of `prod3`:

```sh
npm run install:ci
npm run build
node scripts/local-db.mjs
npm start
```

Use the loopback URL printed by the Worker. The package uses a Next-style App Router on Vinext/Vite/Cloudflare Workers. `npm start` expects the built Worker and local Wrangler state. [Database initializer](../../scripts/local-db.mjs) applies the checked-in Drizzle journal to an independent local D1 DB and refuses to overwrite an existing unmarked state. If provisioning fails, report the error; don't point setup at production. No provider key is required for automated tests. An ordinary local planner without a Groq binding cannot return a live AI reply; that is expected, not a sign that the legacy route should be enabled.

Use disposable accounts and synthetic prompts. Keep credentials, personal chat history, real database exports and browser recordings out of source and bug reports.
