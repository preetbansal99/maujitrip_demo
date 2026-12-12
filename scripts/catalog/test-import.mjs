import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {prepareCatalog,verify,localSQL} from "./prepare.mjs";
import {catalogDigest,catalogStatements} from "../../lib/server/catalog-load.mts";

const capture=JSON.parse(readFileSync("lib/server/catalog-reviewed.json","utf8"));
verify(capture,localSQL(capture));
const db=new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys=ON;");
db.exec(readFileSync("drizzle/0002_catalog.sql","utf8"));
db.exec(localSQL(capture));
const active=()=>db.prepare("SELECT edition FROM catalog_active").get().edition;
assert.equal(active(),capture.digest);

// Synthetic fixture is transient: it must never replace the reviewed file.
const sample={
  capturedAt:"2100-01-01T00:00:00Z",
  packages:[{slug:"test",sourceUrl:"https://maujitrip.com/holidays",title:"O'Brien; ? \"test\"",priceInr:123.45,days:1,itinerary:[{day:1,title:"A"}]}],
};
const snap=prepareCatalog(sample);
assert.equal(snap.tables.catalog_items[0][14],12345);
const staging=catalogStatements(snap);
for(const {sql,params} of staging.slice(0,-2))db.prepare(sql).run(...params);
db.prepare(staging.at(-1).sql).run(...staging.at(-1).params);
assert.equal(active(),capture.digest,"partial import switched the active pointer");
db.exec(localSQL(snap));assert.equal(active(),snap.digest);
db.exec(localSQL(capture));assert.equal(active(),snap.digest,"older capture accidentally downgraded the active pointer");
assert.equal(db.prepare("SELECT title FROM catalog_items WHERE edition=?").get(snap.digest).title,sample.packages[0].title);
const edited=structuredClone(snap);edited.tables.catalog_items[0][4]="Changed";
assert.throws(()=>catalogStatements(edited),/digest/);
assert.notEqual(catalogDigest(edited),snap.digest);
assert.throws(()=>prepareCatalog({...sample,packages:[...sample.packages,...sample.packages]}),/Duplicate slug/);
for(const invalid of [{priceInr:-1},{priceInr:5.555},{sourceUrl:"https://example.org/other"},{sourceUrl:"https://maujitrip.com/page?private=x"},{slug:"../wrong"},{itinerary:[{day:2,title:"B"}]}])
  assert.throws(()=>prepareCatalog({...sample,packages:[{...sample.packages[0],...invalid}]}));
assert.throws(()=>prepareCatalog({...sample,flights:sample.packages}),/supplier fares/);
assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
db.close();
console.log("Import checks passed: integrity, full replay, partial import, stale release, paise, content pinning, duplicate keys, invalid URLs, bad days and no fabricated fares.");
