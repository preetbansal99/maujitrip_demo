# Catalogue, account and storage boundaries

[The Studio read layer](../../lib/server/catalog.ts) imports `lib/server/catalog-frozen.json`, a reviewed snapshot. It is not supplier inventory, real-time fares, ticket availability, booking or payments. Null prices remain unknown. Activities describe package inclusions, not standalone tickets. Historical D1 catalogue import instructions in [CATALOG.md](../../docs/CATALOG.md) are not the Studio deployment procedure. Review source evidence before updating the pin; preserve slugs and verify both catalogue and detail pages.

Cloudflare D1 binding `DB` holds demo accounts, sessions, owned saved trips/preferences and planner quota tables. Read [schema](../../db/schema.ts) and [migration journal](../../drizzle/meta/_journal.json). `0004` adds idempotency; `0005` adds the Groq rolling budget. Create a new reviewed migration for schema changes; never rewrite an applied migration. A site copy needs a separate DB, not a copy of existing users or rows.

Validate owner isolation using two local browser profiles. Keep browser chat history, preferences and persisted trips distinct. Verify the current read path before editing sample-estimator data or assuming a schema entry means Studio reads it.

**Open mismatch:** The checked-in Studio display snapshot is newer than the normalized `catalog-reviewed.json` used by offline tools. [check-pin.mjs](../../scripts/catalog/check-pin.mjs) fails at timestamp parity. Do not treat the older pin as Studio’s live data or overwrite either snapshot to make the check green.
