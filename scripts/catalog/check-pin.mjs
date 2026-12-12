// Compare the display snapshot with the offline, normalized SQL inputs.
// The two hashes use different serialization formats and should not be equal.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalogDigest, columns} from "../../lib/server/catalog-load.mts";
const read = name => JSON.parse(readFileSync("lib/server/catalog-" + name + ".json", "utf8"));
const pin = read("reviewed");
const view = read("frozen");
assert.equal(pin.digest, catalogDigest(pin), "Normalized pin changed without a review");
assert.equal(Date.parse(view.capturedAt), Date.parse(pin.capturedAt));
const {catalog_items: items, catalog_item_details: details, catalog_itinerary: days, catalog_info: info, catalog_sources: sources} = pin.tables;
const camel = name => name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const visible = new Map(view.rows.map(row => [row.id, row]));
assert.equal(visible.size, items.length);
assert.equal(visible.size, view.rows.length);
for (const row of items) {
  const item = visible.get(row[0]);
  assert.ok(item, "Missing item "+row[0]);
  columns.catalog_items.forEach((key, index) => {
    if (["source_id", "detail_url", "listing_url"].includes(key)) return;
    assert.equal(row[index], item[camel(key)] ?? null, item.slug + " " + key);
  });
  const pairs = details.filter(r => r[0] === row[0]).map(([, field, , value]) => [field, value]);
  assert.deepEqual(pairs, JSON.parse(item.details), item.slug + " details");
  const itinerary = days.filter(r => r[0] === row[0]).map(day =>
    Object.fromEntries(columns.catalog_itinerary.slice(1).map((name, i) => [camel(name), day[i+1]])));
  assert.deepEqual(itinerary, JSON.parse(item.daysList), item.slug + " days");
}
assert.equal(info.filter(row=>!row[2].endsWith("_versions")).length, view.info.length);
for (const item of view.info) {
  const record=info.find(row=>row[2]===item.section && row[3]===item.slug);
  assert.ok(record, item.slug);
  assert.deepEqual(record.slice(4),[item.category??null,item.heading,item.body??null],item.slug);
  const version = info.find(row=>row[2]===item.section+"_versions" && row[3]===item.slug);
  assert.equal(version?.[5]??null,item.sourceUpdatedMonth??null,item.slug);
}
for (const [, url] of sources) {
  const source = new URL(url);
  assert.ok(source.protocol==="https:" && ["maujitrip.com","www.maujitrip.com"].includes(source.hostname));
  assert.ok(!source.search && !source.hash && !source.username && !source.password);
}
console.log("Matched %d listings, %d itinerary days and %d information rows.",items.length,days.length,view.info.length);
