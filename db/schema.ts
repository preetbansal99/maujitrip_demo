import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, uniqueIndex, check, primaryKey, foreignKey } from "drizzle-orm/sqlite-core";

export const trips = sqliteTable("trips", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  createdAt: text("created_at").notNull(),
  fingerprint: text("fingerprint").notNull(),
  title: text("title").notNull(),
  snapshot: text("snapshot").notNull(),
}, (trip) => [
  check("trip_id_format", sql`length(${trip.id}) = 36`),
  check("trip_owner_format", sql`length(${trip.owner}) = 64`),
  check("trip_json", sql`json_valid(${trip.snapshot})`),
  uniqueIndex("unique_owner_plan").on(trip.owner, trip.fingerprint),
  index("trips_by_owner").on(trip.owner, trip.createdAt),
]);

export const preferences = sqliteTable("preferences", {
  owner: text("owner").primaryKey(),
  note: text("note").notNull(),
}, (pref) => [
  check("preference_owner_format", sql`length(${pref.owner}) = 64`),
  check("notes_limit", sql`length(${pref.note}) <= 2000`),
]);

export const demoAccounts = sqliteTable("demo_accounts", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  salt: text("salt").notNull(),
  passwordHash: text("password_hash").notNull(),
});

export const demoSessions = sqliteTable("demo_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull().references(() => demoAccounts.id, { onDelete: "cascade" }),
  expires: integer("expires").notNull(),
}, (session) => [index("demo_sessions_expire").on(session.expires)]);

export const demoAuthLimits = sqliteTable("demo_auth_limits", {
  key: text("key").primaryKey(),
  bucket: integer("bucket").notNull(),
  hits: integer("hits").notNull(),
}, (limit) => [index("demo_auth_limits_bucket").on(limit.bucket)]);

// Public catalogue editions are independent of accounts and saved trip snapshots.
// A complete edition is staged before the single active pointer is switched.
export const catalogEditions = sqliteTable("catalog_editions", {
  digest: text("digest").primaryKey(),
  capturedAt: text("captured_at").notNull(),
  loadedAt: text("loaded_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, t => [check("catalog_digest_length", sql`length(${t.digest}) = 64`)]);

export const catalogActive = sqliteTable("catalog_active", {
  id: integer("id").primaryKey(),
  edition: text("edition").notNull().references(() => catalogEditions.digest),
}, t => [check("catalog_single_edition", sql`${t.id}=1`)]);

export const catalogSources = sqliteTable("catalog_sources", {
  edition: text("edition").notNull().references(() => catalogEditions.digest),
  id: integer("id").notNull(),
  url: text("url").notNull(),
}, t => [
  primaryKey({columns:[t.edition,t.id]}),
  uniqueIndex("catalog_unique_url").on(t.edition,t.url),
]);

// A flight route is not a ticket, and a listed hotel destination is not
// evidence of an available room. Unknown dates, costs and codes stay NULL.
export const catalogItems = sqliteTable("catalog_items", {
  edition: text("edition").notNull(),
  id: integer("id").notNull(),
  sourceId: integer("source_id").notNull(),
  kind: text("kind").notNull(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  destination: text("destination"),
  city: text("city"),
  country: text("country"),
  domestic: integer("domestic", {mode:"boolean"}),
  origin: text("origin"),
  originCode: text("origin_code"),
  destinationCode: text("destination_code"),
  days: integer("days"),
  nights: integer("nights"),
  amountPaise: integer("amount_paise"),
  listPricePaise: integer("list_price_paise"),
  twoAdultTotalPaise: integer("two_adult_total_paise"),
  minTravellers: integer("min_travellers"),
  maxTravellers: integer("max_travellers"),
  hotelStars: integer("hotel_stars"),
  mealPlan: text("meal_plan"),
  priceBasis: text("price_basis"),
  taxNote: text("tax_note"),
  summary: text("summary"),
  status: text("status"),
  detailUrl: text("detail_url"),
  listingUrl: text("listing_url"),
  sourceSection: text("source_section"),
  note: text("note"),
  category: text("category"),
  code: text("code"),
  expiresOn: text("expires_on"),
  displayCount: integer("display_count"),
}, t => [
  primaryKey({columns:[t.edition,t.id]}),
  foreignKey({columns:[t.edition,t.sourceId],foreignColumns:[catalogSources.edition,catalogSources.id]}),
  uniqueIndex("catalog_kind_slug").on(t.edition,t.kind,t.slug),
  index("catalog_kind_place").on(t.edition,t.kind,t.destination,t.id),
  check("catalog_kind", sql`${t.kind} IN ('packages','hotels','flights','buses','activities','destinations','offers','searchForms','categories')`),
  check("catalog_domestic", sql`${t.domestic} IN (0,1)`),
  check("catalog_duration", sql`${t.days} > 0 AND ${t.nights} >= 0`),
  check("catalog_price", sql`${t.amountPaise} >= 0 AND ${t.listPricePaise} >= 0 AND ${t.twoAdultTotalPaise} >= 0`),
  check("catalog_party", sql`${t.minTravellers}>0 AND ${t.maxTravellers}>0 AND ${t.minTravellers} <= ${t.maxTravellers}`),
  check("catalog_stars", sql`${t.hotelStars} BETWEEN 1 AND 5`),
]);

export const catalogItinerary = sqliteTable("catalog_itinerary", {
  edition: text("edition").notNull(),
  itemId: integer("item_id").notNull(),
  day: integer("day").notNull(),
  title: text("title"),
  description: text("description"),
  place: text("place"),
  hotel: text("hotel"),
  mealCodes: text("meal_codes"),
}, t => [
  primaryKey({columns:[t.edition,t.itemId,t.day]}),
  foreignKey({columns:[t.edition,t.itemId],foreignColumns:[catalogItems.edition,catalogItems.id]}),
  check("catalog_day_number",sql`${t.day}>0`),
]);

// Dedicated rows preserve source ordering; no comma splitting, especially
// for multi-word locations and clauses with commas.
export const catalogItemDetails = sqliteTable("catalog_item_details", {
  edition: text("edition").notNull(),
  itemId: integer("item_id").notNull(),
  field: text("field").notNull(),
  position: integer("position").notNull(),
  value: text("value").notNull(),
}, t => [
  primaryKey({columns:[t.edition,t.itemId,t.field,t.position]}),
  foreignKey({columns:[t.edition,t.itemId],foreignColumns:[catalogItems.edition,catalogItems.id]}),
  index("catalog_facets").on(t.edition,t.field,t.value,t.itemId),
  check("catalog_position",sql`${t.position}>=0`),
]);

export const catalogInfo = sqliteTable("catalog_info", {
  edition: text("edition").notNull(),
  id: integer("id").notNull(),
  sourceId: integer("source_id").notNull(),
  section: text("section").notNull(),
  slug: text("slug").notNull(),
  category: text("category"),
  heading: text("heading").notNull(),
  body: text("body"),
}, t => [
  primaryKey({columns:[t.edition,t.id]}),
  foreignKey({columns:[t.edition,t.sourceId],foreignColumns:[catalogSources.edition,catalogSources.id]}),
  uniqueIndex("catalog_sections").on(t.edition,t.section,t.slug),
]);

// Fixed slots are reused each UTC day; never store prompts or account IDs.
export const liveIdeasQuota = sqliteTable("live_ideas_quota", {
  slot: integer("slot").primaryKey(),
  day: text("day").notNull(),
  ownerHash: text("owner_hash").notNull(),
  // Existing slots are intentionally NULL until reused on a later UTC day.
  requestHash: text("request_hash"),
  groqAt: integer("groq_at"),
  groqTokens: integer("groq_tokens"),
}, (q) => [
  check("live_ideas_slot", sql`${q.slot} BETWEEN 1 AND 40`),
  check("live_ideas_owner", sql`length(${q.ownerHash}) = 64`),
  uniqueIndex("unique_live_turn").on(q.day, q.requestHash),
]);

// Rolling Groq allocation shared by all Studio users; no prompts or identities.
export const groqMinuteUsage = sqliteTable("groq_minute_usage", {
  id: integer("id").primaryKey(),
  reservedAt: integer("reserved_at").notNull(),
  tokenBudget: integer("token_budget").notNull(),
});
