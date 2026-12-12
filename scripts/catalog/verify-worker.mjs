// Smoke-test ONLY against a newly created, disposable local Worker database.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const input = JSON.parse(readFileSync("lib/server/catalog-reviewed.json","utf8"));
const catalog=input.tables.catalog_items;
const byKind=k=>catalog.filter(r=>r[2]===k);
const packages=byKind("packages");
const base="http://127.0.0.1:4681";
let checks=0;
async function assertPage(path,code=200,options={}) {
  const response=await fetch(base+path,{...options,redirect:"manual"});
  const text=await response.text();
  assert.equal(response.status,code, path+": "+response.status+" "+text.slice(0,150));checks++;
  return path.startsWith("/api/")?JSON.parse(text):text;
}
const token=process.env.CATALOG_TOKEN;
assert.ok(packages.length>=16,"Review assertions when updating the capture");
if(token){
  const page=await assertPage("/api/holidays");
  assert.equal(page.count,0); assert.equal(page.capturedAt,null);
  assert.match(await assertPage("/holidays"),/imported yet/);
  const post=(token,code,body)=>assertPage("/api/catalog/import",code,{method:"POST",headers:{authorization:"Bearer "+token},body});
  await post("bad",403); await post(token,400,'{"external":"not permitted"}');
  const write=await post(token,200);
  assert.equal(write.digest,input.digest);assert.equal(write.state,"activated");
  assert.equal((await post(token,200)).state,"unchanged");
} else {
  await assertPage("/api/catalog/import",404,{method:"POST"});
}
const list=await assertPage("/api/holidays?limit=48");
assert.doesNotMatch(JSON.stringify(list),/https?:\/\/|sourceUrl|imageUrls|listingUrl|detailUrl/);
assert.equal(list.total,packages.length);assert.equal(list.liveAvailability,false);
assert.equal(list.categories.length,byKind("categories").length);
assert.equal(list.categories.reduce((s,c)=>s+c.packagesCount,0),34);
assert.equal(list.packages.filter(p=>p.taxStatus==="conflicting").length,5);
assert.ok(list.packages.every(p=>p.twoAdultTotalInr>0));
assert.equal((await assertPage("/api/holidays?destination=not-a-place")).count,0);
assert.equal((await assertPage("/api/holidays?theme=madeup")).count,0);
assert.equal((await assertPage("/api/holidays?destination=%25")).count,0);
assert.equal((await assertPage("/api/holidays?destination=Jaipur")).packages.every(p=>p.places.includes("Jaipur")||p.title.includes("Jaipur")||p.destination.includes("Jaipur")),true);
assert.ok((await assertPage("/api/holidays?destination=Jaipur")).count>0);
assert.equal((await assertPage("/api/holidays?limit=1&page=2")).packages[0].slug,packages[1][3]);
for(const row of packages){
  const item=(await assertPage("/api/holidays/"+row[3])).package;
  assert.equal(item.title,row[4]);assert.equal(item.priceInr,row[14]==null?null:row[14]/100);
  assert.equal(item.itinerary.length,input.tables.catalog_itinerary.filter(r=>r[0]===row[0]).length);
  assert.equal(item.inclusions.length,input.tables.catalog_item_details.filter(r=>r[0]===row[0]&&r[1]==="inclusions").length);
  const html=await assertPage("/holidays/"+row[3]);
  assert.ok(html.includes(row[4].split(/\s+/).slice(0,2).join(" ")));
}
const goa=(await assertPage("/api/holidays/goa-family-getaway")).package;
assert.equal(goa.days,4);assert.equal(goa.itinerary.length,4);assert.equal(goa.twoAdultTotalInr,30448);
assert.equal(goa.priceInr,14499);assert.ok(goa.exclusions.some(x=>/flight/i.test(x)));
assert.match(await assertPage("/holidays?destination=Goa"),/Goa Family Getaway/);
assert.match(await assertPage("/holidays/themes/family"),/Goa Family Getaway/);
assert.match(await assertPage("/holidays/themes/no-such-theme"),/No matching listings/);
await assertPage("/api/holidays/not-real",404);
await assertPage("/holidays/not-real",404);
for (const kind of ["hotels","flights","buses","activities"]){
  const payload=await assertPage("/api/"+kind);
  assert.equal(payload.total,byKind(kind).length);
  assert.equal(payload.liveAvailability,false);
  await assertPage(kind==="buses"?"/bus":"/"+kind);
}
for(const kind of ["destinations","offers","categories","searchForms","policies","faqs","guides"]){
  const payload=await assertPage("/api/catalog/"+kind+"?limit=48");
  assert.equal(payload.total??payload.count,byKind(kind).length+input.tables.catalog_info.filter(r=>r[2]===kind).length);
}
await assertPage("/api/catalog/notfound",404);
assert.equal((await assertPage("/api/flights?from=DEL&to=GOI")).flights[0].priceInr,null);
assert.equal((await assertPage("/api/buses?from=Delhi&to=Jaipur")).buses[0].pricePerSeat,null);
assert.equal((await assertPage("/api/hotels?destination=Goa")).hotels[0].pricePerNight,3949);
assert.equal((await assertPage("/api/activities")).count,0);
const policy=(await assertPage("/api/catalog/policies")).policies;
assert.equal(policy.length,11);
assert.equal(policy.find(x=>x.slug==="cancellation-charges").sourceUpdatedMonth,"2024-01");
const offers=(await assertPage("/api/catalog/offers")).offers;
assert.ok(offers.some(x=>x.status==="advertised"&&x.capInr===150));
assert.equal(offers.filter(x=>x.status==="expired").length,4);
const home=await assertPage("/");
assert.match(home,/Goa Family Getaway/);
assert.doesNotMatch(home,/Spree hotel offer|MAUJIFIRST|unbrandonline|images\.unsplash/);
assert.match(await assertPage("/cancellation-refund"),/Supplier and bank processing|10.15 working days/);
assert.match(await assertPage("/bus?from=Delhi&to=Jaipur"),/Delhi to Jaipur/);
assert.match(await assertPage("/flights?from=DEL&to=GOI"),/Delhi to Goa/);
assert.match(await assertPage("/hotels?destination=Goa"),/Taj Resort/);
for(const route of ["/","/account","/planner","/cancellation-refund","/terms","/privacy-policy","/user-agreement"])await assertPage(route);
console.log({ok:true,mode:token?"secret-gated D1 batch":"SQL file + disabled endpoint",checks,packages:packages.length});
