# Public catalogue

The app reads `lib/server/catalog-frozen.json` through `lib/server/catalog.ts`. This is **not** a live supplier feed or a D1-backed catalogue endpoint. D1 stores the demo accounts, saved trips and preferences. Schema migration 0002 also defines catalogue tables for local analysis. The web app has no HTTP importer.

This edition includes 190 listings and search definitions: 16 packages, 8 hotel listings, 48 bus routes, 24 flight routes, 68 destinations, 6 categories, 15 offers and 5 search forms. There are 97 itinerary days, 35 FAQ entries and 11 policy summaries. Missing data is not inventory, and advertised prices are not quotes. Some offers have expired. See the [source review](research/catalogue-refresh-2026-12-12.json).

## Local SQL and SQLite

The reviewed normalized tables and checksums are in `lib/server/catalog-reviewed.json`. From the project root with Node 24 and the locked dependencies:

```sh
node scripts/catalog/check-pin.mjs
node scripts/catalog/test-import.mjs
node scripts/catalog/prepare.mjs --from-pin
node scripts/catalog/export.mjs work/catalog-review.sqlite
```

The third command verifies the pin and writes a replayable local seed at `work/catalog.sql`. The fourth creates a standalone SQLite file containing only catalogue tables. Pick an unused output name: the tool refuses to overwrite a database. No user data is copied. These files stay out of Git.

- `catalog_editions` and `catalog_active`: digest, capture time and validated active snapshot.
- `catalog_sources`: public source references; do not insert credentials or tracking URLs.
- `catalog_items`: edition, kind, slug, route and price fields in paise.
- `catalog_item_details`: ordered amenities, highlights, themes and related attributes.
- `catalog_itinerary`: per-day detail for each package.
- `catalog_info`: FAQ and policy summaries; version markers are not additional policies.

## Review before updating

Review raw public records offline. `node scripts/catalog/prepare.mjs reviewed-file.json` validates and stages the SQL. The `--pin` option replaces the normalized pin only, **not** the frozen API snapshot. Regenerate and review the frozen view separately, compare keys, durations, prices, itinerary and policy rows, and commit the two files together. A SQL import alone does not change the displayed data.

Try `GET /api/holidays?destination=Goa`, `GET /api/holidays/goa-family-getaway`, `GET /api/hotels`, `GET /api/flights`, `GET /api/buses` and `GET /api/catalog/faqs`. Pagination defaults to 24 and caps at 48. A route without a verified fare should stay unpriced.
