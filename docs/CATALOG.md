# Separate showcase deployment

This hosted demo reads published travel listings from `lib/server/catalog-frozen.json`, a read-only export of the verified catalogue. Demo logins and saved trips still use this Site’s own separate database. No catalog import endpoint, shared user accounts, trip data, or live supplier credentials are deployed here.

The legacy operational notes below describe the original D1-backed catalogue deployment, not a live write capability on this separate Site.

# MaujiTrip public catalogue

The catalogue is a reviewed **snapshot**, not an availability feed. All listings,
prices, filter counts, daily schedules, policy summaries and homepage catalogue
sections are read from Cloudflare D1. No supplier, room, ticket, payment, live
fare or reservation service is connected. The trip planner is still a separate
sample estimator; it is not permitted to sell a catalogue price as a quote.

Production has no import endpoint after activation. Local SQL replay remains available; a future update must deliberately restore the reviewed, token-gated importer from release history, activate a reviewed snapshot, and remove the endpoint again.

## Data dictionary

`drizzle/0002_catalog.sql` adds seven tables. The prior trip and demo-account
migrations are unchanged.

- `catalog_editions`: SHA-256 of the ordered normalized rows and capture time.
  The capture timestamp is UTC. The insertion timestamp is not a last-checked date.
- `catalog_active`: one active edition. The switch only occurs after all five
  data tables contain the expected row counts. Reruns are idempotent and old
  timestamps cannot overwrite newer releases.
- `catalog_sources`: private provenance (one primary source URL per edition
  and source ID). Listing/detail links and original image addresses are
  retained for review only, not embedded, hotlinked or returned by the public API.
- `catalog_items`: stable public key (kind, slug); internal edition-scoped
  numeric ID. Includes route endpoints, days, nights, currency amounts in
  integer paise, distinct per-person/list/two-adult amounts, tax notes,
  party bounds, stay details and source status. Unknown fields remain NULL.
- `catalog_item_details`: ordered place, country, theme, inclusion, exclusion,
  image reference, amenity or form-field rows. Extra attributes include
  discountPercent, capPaise, flatPaise, rating and reviewCount. Do not infer
  a live price from a route, discount or category badge.
- `catalog_itinerary`: item ID, day, title, description, place, stated
  lodging and meal codes. Summary-level caveats take precedence over badges.
- `catalog_info`: policy and FAQ summaries; where a source published a
  prior update month it is recorded as a companion `policies_versions`
  row keyed to the same slug. These version rows are not additional policies.

The reviewed 12 Dec 2026 (India time) release has 16 holiday packages and 97
day rows, 8 advertised hotel cards, 9 flight and 45 bus corridors, 29 listed
destinations (two source anomalies omitted), 6 category definitions, 13 offer
records including expired and undated examples, 5 search-form definitions,
11 policy summaries and 7 FAQs. There is no standalone activity inventory.
The homepage only displays advertised offers with a non-past stated expiry.
The offers API is an archive; inspect status and expiry before using one.
Source category display counts may not agree with package details. The app
computes its own counts from the imported package tags.

## Reproduce locally

Run these commands from the site root after installing the locked dependencies.
Use Node 24, or Node 22.13+ with the experimental type-stripping flag enabled for
the TypeScript helper imported by the scripts.

    node scripts/catalog/prepare.mjs --from-pin
    node scripts/catalog/test-import.mjs
    node node_modules/typescript/bin/tsc --noEmit --incremental false
    npm run build
    bash scripts/catalog/verify-local.sh
    MODE=local bash scripts/catalog/verify-local.sh

Each smoke run starts a fresh loopback-only Worker at 127.0.0.1:4681 against
a unique, temporary local D1 directory. The first run generates a transient
operator secret to exercise the authenticated import; the second loads the
SQL file twice and tests the disabled operator route. These scripts never
point at the hosted database. The assertions target this reviewed edition;
update them deliberately for future captures.

For an existing preview, apply **pending** migrations in filename order to
the preview D1 first (see the site README). Then load only the separate data
file, and start the local Worker:

    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file work/catalog.sql
    npm start

To create an independent, catalogue-only SQLite file from the pin:

    node scripts/catalog/export.mjs work/catalog-review.sqlite

It will refuse to overwrite an existing file. No account, trip, session or
preference tables are copied. This export is not a live D1 dump.

## Updating the catalogue

1. Review the public-only JSON. Root keys are `capturedAt` (ISO), `packages`,
   `hotels`, `flights`, `buses`, `activities`, `destinations`, `offers`,
   `categories`, `searchForms`, `policies`, `faqs` and `guides`. Every item
   requires a slug, title and canonical source URL. See the strict input
   schemas in `scripts/catalog/prepare.mjs` for exact fields.
2. Run `node scripts/catalog/prepare.mjs <reviewed-file.json>` without --pin.
   It validates and verifies a local SQLite import twice, writing data SQL in
   ignored `work/`. Quarantined source records are omitted. Never insert a
   fake fare, customer detail, tracking query, API key or booking reference.
3. Inspect the counts and source evidence. For a new release, use a later
   capture time and repeat with `--pin` to author the reviewed server-only
   bundle. Review its digest, run the tests above, and build. Migration
   files are schema-only and must never be used to ship seed rows.
4. On hosted Sites, use the existing D1 binding and a temporary server-only
   `CATALOG_IMPORT_TOKEN` with at least 32 random characters. Do not put its
   value in code, docs, chat, public JS, a query string or a tracked file.
   Once the reviewed build and migrations are active, the operator sends
   an **empty POST** to `/api/catalog/import` with a Bearer authorization
   header. Only the pinned data can be imported. The endpoint accepts no
   URL, payload, SQL, credentials for another service or unreviewed file.
   The same digest returns unchanged; an older version returns conflict.
   Remove the secret immediately after success, then verify disabled status.
5. Check the public API and views, especially the Goa per-person price,
   two-adult estimate and exclusions, the Jaipur place search, the Family
   category, hotel price basis, DEL–GOI null fare, bus rows and policy dates.
   Check that user sessions and saved trips still work.

An operator with database maintenance privileges can restore a prior verified
edition by switching the singleton pointer inside an authorised maintenance
transaction after checking its row counts. On managed Sites without direct
writes, re-review the previous facts, give them a fresh verification date,
and use the same release procedure. An application rollback can use the old
build without dropping tables or removing user records.

## Read API

- GET /api/holidays?destination=Jaipur&theme=adventure
- GET /api/holidays/goa-family-getaway
- GET /api/hotels?destination=Goa
- GET /api/flights?from=DEL&to=GOI
- GET /api/buses?from=Delhi&to=Jaipur
- GET /api/activities
- GET /api/catalog/{destinations,categories,offers,searchForms,policies,faqs,guides}

Listings support `page` and `limit` (24 default, 48 maximum). `count` is the
current page size; `total` is the number of matched listings. INR is converted
from paise only at the API boundary. No match means an empty result. An unknown
package slug returns 404. No imported edition has a null capture time and zero
rows. Table or query failures return 503, not sample inventory. All user filters
are bound parameters; wildcard characters are treated literally.
