// Local operator tool: validate a reviewed public-only capture, stage D1 SQL
// outside the migration tree and optionally pin that exact data for the server.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { catalogDigest, catalogStatements, tableOrder } from "../../lib/server/catalog-load.mts";

const content=z.string().trim().min(1).max(12000).refine(s=>!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s),"Invalid control character");
const label=content.refine(s=>s.length<=500,"Label too long");
const web=z.string().url().max(2048).refine(s=>{
  const u=new URL(s);
  return u.protocol==="https:"&&!u.username&&!u.password&&!u.port;
},"HTTPS URL required");
const url=web.refine(s=>{
  const u=new URL(s);
  return ["maujitrip.com","www.maujitrip.com"].includes(u.hostname)&&!u.search&&!u.hash;
},"Only canonical public MaujiTrip links are allowed");
const slug=z.string().regex(/^[a-z0-9][a-z0-9_-]{0,299}$/);
const optional=z.preprocess(v=>v===""?null:v,label.nullish());
const money=z.number().finite().nonnegative().max(1e9).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-5,"Expected rupees to two decimals").nullish();
const number=z.number().int().positive().max(10000).nullish();
const textArray=z.array(content).nullish();
const itemSchema=z.object({
  sourceUrl:url,slug,title:label,destination:optional,city:optional,country:optional,domestic:z.boolean().nullish(),
  origin:optional,originCode:optional,destinationCode:optional,days:number,nights:z.number().int().min(0).max(10000).nullish(),
  priceInr:money,listPriceInr:money,twoAdultTotalInr:money,minTravellers:number,maxTravellers:number,
  hotelStars:z.number().int().min(1).max(5).nullish(),mealPlan:optional,priceBasis:optional,taxNote:optional,
  discountPercent:z.number().min(0).max(100).nullish(),capInr:money,flatInr:money,
  rating:z.number().min(0).max(5).nullish(),reviewCount:z.number().int().nonnegative().nullish(),freeCancellationBadge:z.boolean().nullish(),
  requiresQuote:z.literal(true).nullish(),countries:textArray,status:optional,currency:z.literal("INR").nullish(),availability:optional,detailUrl:url.nullish(),listingUrl:url.nullish(),
  sourceSection:optional,region:optional,note:content.nullish(),category:optional,code:optional,expiresOn:optional,
  primaryTheme:optional,badgeOnly:z.boolean().nullish(),twoAdultTotalBasis:optional,taxStatus:optional,placesSource:optional,
  resultsCount:z.number().int().nonnegative().nullish(),resultsUrl:url.nullish(),
  displayCount:z.number().int().nonnegative().nullish(),
  description:content.nullish(),itinerary:z.array(z.object({
    day:z.number().int().positive(),title:optional,description:content.nullish(),place:optional,hotel:optional,mealCodes:optional,
  }).strict()).nullish(),
  themes:textArray,places:textArray,inclusions:textArray,exclusions:textArray,imageUrls:z.array(web).nullish(),highlights:textArray,
  amenities:textArray,fields:textArray,options:textArray,
}).strict();
const infoSchema=z.object({slug,sourceUrl:url,title:label,description:content.nullish(),category:optional,sourceUpdatedMonth:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullish()}).strict();
const kinds=["packages","flights","hotels","buses","activities","destinations","offers","searchForms","categories"];
const sections=["policies","faqs","guides"];
const inputSchema=z.object({
  capturedAt:z.string().datetime({offset:true}),
  ...Object.fromEntries(kinds.map(k=>[k,z.array(itemSchema).default([])])),
  ...Object.fromEntries(sections.map(k=>[k,z.array(infoSchema).default([])])),
}).strict();

const paise=n=>n==null?null:Math.round(n*100);
const key=value=>value.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");

export function prepareCatalog(raw) {
  const input=inputSchema.parse(raw);
  const capturedAt=new Date(input.capturedAt).toISOString();
  const tables=Object.fromEntries(tableOrder.map(t=>[t,[]]));
  const urls=new Map();
  const source=url=>{
    if (!urls.has(url)) {
      urls.set(url,urls.size+1);
      tables.catalog_sources.push([urls.get(url),url]);
    }
    return urls.get(url);
  };
  const seen=new Set();
  for(const kind of kinds) for(const row of input[kind]) {
    if (row.status==="quarantined") continue;
    const unique=kind+"/"+row.slug;
    if(seen.has(unique)) throw new Error("Duplicate slug: "+unique);
    seen.add(unique);
    const id=tables.catalog_items.length+1;
    tables.catalog_items.push([id,source(row.sourceUrl),kind,row.slug,row.title,row.destination,row.city,row.country,
      row.domestic!=null ? +row.domestic : row.region==="domestic"?1:row.region==="international"?0:row.country?+(row.country==="India"):row.countries?.length?+row.countries.every(c=>c==="India"):null,row.origin,row.originCode,row.destinationCode,row.days,row.nights,
      paise(row.priceInr),paise(row.listPriceInr),paise(row.twoAdultTotalInr),row.minTravellers,row.maxTravellers,
      row.hotelStars,row.mealPlan,row.priceBasis,row.taxNote,row.description,row.status,row.detailUrl,row.listingUrl,row.sourceSection,
      row.note,row.category,row.code,row.expiresOn,row.displayCount].map(x=>x??null));
    const days=new Set();
    for (const d of row.itinerary??[]) {
      if(days.has(d.day)||row.days && d.day>row.days||!d.title&&!d.description&&!d.place) throw new Error("Invalid itinerary day in "+unique);
      days.add(d.day);
      tables.catalog_itinerary.push([id,d.day,d.title??null,d.description??null,d.place??null,d.hotel??null,d.mealCodes??null]);
    }
    if ((kind==="buses"||kind==="flights")&&row.priceInr!=null)throw new Error("Route references must not contain supplier fares");
    if(row.capInr!=null) tables.catalog_item_details.push([id,"capPaise",0,String(paise(row.capInr))]);
    if(row.flatInr!=null) tables.catalog_item_details.push([id,"flatPaise",0,String(paise(row.flatInr))]);
    for (const field of ["rating","reviewCount","freeCancellationBadge","availability","discountPercent","primaryTheme","badgeOnly","twoAdultTotalBasis","taxStatus","placesSource","resultsCount","resultsUrl"]) {
      if (row[field]!=null) tables.catalog_item_details.push([id,field,0,String(row[field])]);
    }
    for (const field of ["themes","countries","places","inclusions","exclusions","highlights","imageUrls","amenities","fields","options"]) {
      const values=row[field]??[];
      for (const [index,value] of values.entries()) {
        if(field==="themes"&&!key(value)) throw new Error("Invalid theme in "+unique);
        tables.catalog_item_details.push([id,field,index,field==="themes"?key(value):value]);
      }
    }
  }
  for(const section of sections) for(const row of input[section]) {
    tables.catalog_info.push([tables.catalog_info.length+1,source(row.sourceUrl),section,row.slug,row.category??null,row.title,row.description??null]);
    if(row.sourceUpdatedMonth) tables.catalog_info.push([tables.catalog_info.length+1,source(row.sourceUrl),section+"_versions",row.slug,row.category??null,row.sourceUpdatedMonth,null]);
  }
  if(!input.packages.length) throw new Error("Refusing to activate a catalogue without packages.");
  return {digest:catalogDigest({capturedAt,tables}),capturedAt,tables};
}

// SQL literals contain hex only: apostrophes, question marks and semicolons
// from travel names or policy text cannot alter the Wrangler command stream.
export function localSQL(snapshot) {
  return catalogStatements(snapshot).map(({sql,params})=>{
    let i=0;
    return sql.replaceAll("?",()=>{
      const v=params[i++];
      return typeof v==="number"?String(v):"CAST(X'"+Buffer.from(v).toString("hex")+"' AS TEXT)";
    })+";";
  }).join("\n");
}

export function verify(snapshot,sql) {
  const db=new DatabaseSync(":memory:");
  try{
    db.exec("PRAGMA foreign_keys=ON;");
    db.exec(readFileSync("drizzle/0002_catalog.sql","utf8"));
    db.exec(sql);db.exec(sql);
    if(db.prepare("SELECT edition FROM catalog_active").get()?.edition!==snapshot.digest || db.prepare("PRAGMA foreign_key_check").all().length) throw new Error("Inactive edition or foreign key error");
    for(const table of tableOrder) if(db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n!==snapshot.tables[table].length) throw new Error("Unexpected count in "+table);
  }finally{db.close();}
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const file=process.argv[2];
  if(!file) throw new Error("Usage: node scripts/catalog/prepare.mjs <reviewed-catalog.json> [--pin] | --from-pin");
  const snapshot=file==="--from-pin"?JSON.parse(readFileSync("lib/server/catalog-reviewed.json","utf8")):prepareCatalog(JSON.parse(readFileSync(file,"utf8")));
  const sql=localSQL(snapshot);
  verify(snapshot,sql);
  mkdirSync("work",{recursive:true});
  writeFileSync("work/catalog.sql",sql);
  if(process.argv.includes("--pin")) writeFileSync("lib/server/catalog-reviewed.json",JSON.stringify(snapshot)+"\n");
  console.log({capturedAt:snapshot.capturedAt,digest:snapshot.digest,rows:Object.fromEntries(tableOrder.map(t=>[t,snapshot.tables[t].length])),pinned:process.argv.includes("--pin")});
}
