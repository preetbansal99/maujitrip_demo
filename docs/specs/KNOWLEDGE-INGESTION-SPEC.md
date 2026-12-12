# Knowledge, evidence and freshness · MaujiTrip planner

**Phase 2 proposal | 12 December 2026 | Pending owner review.** Based on the company-chatbot kit at `b36483f8`, specifically `chatbot/core/specs/KNOWLEDGE-INGESTION-SPEC.template.md`, both chatbot rules, and the hybrid-search and citations-retrieval skills. This is a bounded *read-only, single-company demo* design, not evidence of an enterprise RAG deployment.

## 1. The source of truth

Use the same server reader as the published catalogue, `lib/server/catalog.ts`. Its input, `lib/server/catalog-frozen.json`, matches the edition recorded in `docs/research/catalogue-refresh-2026-12-12.json`: SHA-256 `e191efc841938b572bd9b4e14e3df840166f9d902134cb6465970d9fea28588a`, captured **2026-12-12 01:44:56 UTC**. Individual records also carry their own capture time, including **2026-12-11 23:52:50 UTC**. Preserve each record's timestamp. This is the checked-in snapshot, not a fresh verification of any supplier site.

| Source facts measured in the snapshot | Allowed interpretation |
| --- | --- |
| 16 package details, 97 itinerary days | The trip, stops, explicit terms and advertised basis, never a reservation. |
| 8 hotel cards | Advertised amenities/rates only, not a vacancy or free cancellation promise. |
| 24 flights and 48 buses | All 72 are route-only, not fares or timetables. |
| 68 area records | 29 listed, 39 itinerary-derived. A stop is not a package. |
| 15 offers | 5 advertised, 4 expired, 6 undated. An advertised status alone is insufficient. |
| 6 categories, 5 search forms, 0 independent activity products | Do not turn a category, field, stop or icon into inventory. |
| 35 FAQs and 11 policy summaries in addition to the 190 rows | Reference only, not an account-specific guarantee. |

**Do not blend datasets.** `lib/server/catalog-reviewed.json` is an older import pin. The historical D1 counts in the lower part of `docs/CATALOG.md` are not current. `data/inventory.ts` and `lib/planner/engine.ts` are *illustrative* estimate inputs, never evidence about a supplier. A separately labeled sample estimate may use that engine, but never attach a catalogue citation to a sample price. Private D1 accounts, sessions, saved trips, chats and credentials are excluded from ingestion and lookup.

The refresh manifest has 111 distinct evidence pairs matching 236 records (190 + 46). It is a **delta**, not a complete provenance registry. Use a reviewed internal record link for the remaining 125; do not infer an external source for any of them. Example recorded sources are [Goa Family Getaway](https://maujitrip.com/holidays/packages/goa-family-getaway) and the [flight refund FAQ](https://www.maujitrip.com/faq). Do not fetch them on each chat request. These addresses are provenance, not redirects, tools or declarations of current availability.

## 2. First slice: ask through Send, answer from records

Start with a typed read-only lookup, not a new document index. No ingestion endpoint, browser-supplied source URLs, arbitrary SQL, third-party crawls or embedding service. The server supplies company and subject from configuration and verified session; callers cannot select another company's data.

1. Accept a validated intent, canonical location(s) and optionally a known record slug. Interpret “Delhi” after “hello” as a location, not a generic greeting. Ask one question if the travel direction is ambiguous. Preserve the answer on the next turn. A departure cannot silently become a destination or the reverse.
2. Select exact destinations and route directions first. For “to Goa from Delhi” resolve DEL → GOI. For a package, use `readPackage(slug)` or `readCatalog("packages", query, true)`; the default non-full result omits inclusions, exclusions and day rows. `readCatalog` permits substring matches, so compare normalized canonical fields before stating a match. For `readInfo` load the appropriate category. Use `readDestination` for a single known slug; do not truncate the 68-area universe at the first 48-result API page.
3. Filter by approved active edition, permitted public audience, status, effective dates and product, **before** ranking. Rank the exact package or exact directional route above a place merely appearing in an itinerary. A tie that would change the answer requires one clarification. Return at most three evidence records; check exclusions and conflicts across the full relevant set before truncating.
4. Assemble each fact in trusted server code. A model can propose an allowed intent; it cannot provide identifiers that bypass the lookups, URLs, payment details, prices, terms or permissions. Display unverified general travel suggestions separately from factual claims, not as sourced company statements.
5. Keep claims and sources together in the same assistant turn, including when revisiting that turn. For a missing or contradicted claim, explicitly say what is unconfirmed and offer the relevant public listing or a handoff. Do not imply a booking or a handoff has been sent.

**Evidence contract.** Internally carry `{tenant_id, document_id, version, source_uri, acl_principals, captured_at, effective_date, expires_on, is_active, field_path, value}`. Bind the demo tenant server-side, restricted to the public catalogue. The stable document ID is section-or-kind plus slug (never row ID alone); version is edition hash. Keep timestamp separate from effective date: an unknown date stays null, so no “current” claims. Treat a missing ACL, malformed record, wrong edition, invalid source or unavailable reader as ineligible. The UI gets only a trusted citation ID, local href, human-readable title, record date and claim marker. Resolve citations from the returned evidence set only; no model HTML, markdown links, provider IDs or prompt text.

| Evidence path example | Local target for the reader |
| --- | --- |
| `packages:goa-family-getaway → exclusions` | `/holidays/goa-family-getaway` (also serves under `/holidays/packages/…`) |
| `flights:delhi-to-goa → status` | `/flights?from=DEL&to=GOI`, not a fabricated flight-detail slug |
| `policies:supplier-and-bank-processing → body` | `/cancellation-refund#supplier-and-bank-processing`, using the article IDs in `components/CatalogPolicy.tsx` |
| `faqs:when-is-a-cancelled-flight-refunded → body` | `/flights` with the exact FAQ heading in the source card. The homepage only displays six FAQs. For other FAQs without their own page, expand the exact dated excerpt inline; never invent a fragment. |

Use a strict local route builder, slug allowlist and encoded query values sourced from trusted rows. Never reflect the user's message in a URL. Link and snippet must actually support the claim; reduce or remove the claim if they do not. A generic homepage citation does not pass.

## 3. Privacy and freshness gates

- No raw question, transcript, identifiers, contact data, booking reference, chat history, user profile, payment fields, arbitrary document text or contact URLs to the external router. Default to the existing allowlisted canonical city and predefined topic. Only explicitly approved typed travel fields may be added. Keep consent, sign-in and free-only server quotas. If egress is unsafe, respond from eligible local records or abstain. Regex filters in `lib/ai/chat-privacy.ts` are defense in depth, **not Presidio**.
- A capture is evidence that a record existed then. Show the capture date and “demo listing, not a live quote” for any dated monetary reference. Arithmetic and difference between per-person, per-room and two-adult totals stay in the backend. An absent price is not zero. Price changes, departure dates, supplier status and current availability always need confirmation.
- Evaluate deal expiries by civil date in Asia/Kolkata. Require advertised status and known non-past expiry, reject contradictory dates and absent terms; never infer eligibility. No current-policy promise when effective date is null, only an old update month exists, or sources disagree. Current supplier terms take precedence. A failed catalogue load is not a valid zero-results search.
- Source updates are reviewed offline. Verify schema, digest, row uniqueness, linked parent, coverage and regression fixtures before a single activation. Reject old or mixed editions. Drop stale evidence from active retrieval and invalidate cached responses and references; a replayed turn from a withdrawn edition must not reassert a withdrawn fact.

## 4. Production-only expansion, not present in the demo

If approved for private documents or further companies, use the kit's full pipeline rather than labelling a structured lookup “hybrid RAG”:

1. Allowlist reviewed source connectors and rights. Parse whole documents (Docling / sanitized HTML) as untrusted data. Run **Microsoft Presidio before any chunking, embeddings or transcript egress**, with local recognizers for Indian identity, payment and booking fields. Quarantine unscanned records or redaction failures. Segment by policy heading, FAQ, package/day or table only after redaction; preserve title, breadcrumb, field spans, provenance and version. No raw content in logs.
2. Use reviewed content hashes for incremental updates (CocoIndex), deleting removed sources, not duplicating unchanged records. Store tenant UUID, ACLs, active state and validity interval with every chunk. In shared Postgres, enforce and force RLS with transaction-local verified tenant scope and mandatory matching vector filters. Deny on missing scope. D1 is not Postgres RLS.
3. Prefilter ACL, version and effective dates on both search paths, then fuse BM25 and dense rankings by reciprocal rank fusion; rerank with an approved cross-encoder. Verify factual spans and citations, e.g. LettuceDetect for higher-stakes outputs, then abstain on unverified, conflicting or out-of-scope passages. Do not enable a paid service by default.
4. Tombstone withdrawn material and insert a deletion outbox event atomically. Purge chunks, embeddings, caches and derived artifacts idempotently; retry failures. Reconcile parent and active index IDs nightly. Test tenant separation, removal, replay and stale-cache failures before admitting private documents.

## 5. Evidence acceptance tests for implementation

- `hello → delhi → leaving from Delhi → Goa`: no repeated invitation; one direction question; retain origin; no Delhi package invented. DEL → GOI has no known fare.
- `What does Goa Family Getaway include? Are flights included?`: three nights near Calangute, breakfast and transfers are listed; air and rail tickets **excluded**. A train badge does not override explicit exclusions. Listing starts at ₹14,499/person excluding taxes and fees; the separate ₹30,448 two-adult example includes GST without dates. Never infer a final total by multiplying the first number.
- `When will my cancelled flight be refunded?`: general FAQ (5–7 working days), flight FAQ (7–12 business days) and policy (10–15 working days for flights after supplier processing) differ. Do not promise a day, combine estimates or claim to see an account. Cite the relevant sources and offer follow-up with the provider.
- An itinerary-only stop, null fare, expired/undated code, unsupported destination, a stale version and a missing citation must not produce a saleable offer. Validate ineligible document and malicious URL inputs are ignored; check user and model output cannot inject links or bypass source checks.
- Confirm citations open to supporting records; verify narrow-screen keyboard/focus and back navigation. Record live model tests separately from local catalogue tests and mocks. No end-to-end result is implied by this design review.
