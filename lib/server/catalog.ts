import snapshot from "./catalog-frozen.json";
import { json } from "./http";
import type { catalogItems } from "@/db/schema";

export type TravelKind="packages"|"hotels"|"flights"|"buses"|"activities";
export type CatalogKind=TravelKind|"destinations"|"categories"|"offers"|"searchForms";
export type Params=Record<string,string|string[]|undefined>;
export type Query={destination:string;from:string;to:string;theme:string;page:number;limit:number};
export type Day={day:number;title:string|null;description:string|null;place:string|null;hotel:string|null;mealCodes:string|null};
type Item=Omit<typeof catalogItems.$inferSelect,"edition"|"sourceId"|"domestic"|"listingUrl"|"detailUrl">&{domestic:number|null;capturedAt:string;details:string;daysList:string};
type Category={id:string;title:string;packagesCount:number;startingPrice:number|null};
type Destination={name:string;packagesCount:number;startingPrice:number|null};
type Info={slug:string;section:string;heading:string;body:string|null;category:string|null;sourceUpdatedMonth?:string|null;capturedAt:string};
const price=(p:number|null)=>p===null?null:p/100;

export function catalogQuery(params:Params):Query{
  function text(key:string) {
    const v=params[key];
    return typeof v==="string"?v.trim().slice(0,120):"";
  }
  function number(key:string,defaultValue:number,max:number) {
    const n=Number(text(key));
    return Number.isSafeInteger(n)&&n>0?Math.min(n,max):defaultValue;
  }
  return {destination:text("destination"),from:text("from"),to:text("to"),
    theme:text("theme").toLowerCase().replace(/\s+/g,"-"),page:number("page",1,10000),limit:number("limit",24,48)};
}

function asListing(row:Item){
  const {daysList,details,amountPaise,listPricePaise,twoAdultTotalPaise,domestic, ...fields}=row;
  const extra: Record<string,string[]> = Object.create(null);
  for(const [field,value] of JSON.parse(details) as [string,string][]) (extra[field]??=[]).push(value);
  const itinerary=(JSON.parse(daysList) as Day[]).map(d=>({...d,summary:d.description,stayCity:d.place}));
  const priceInr=price(amountPaise), basis=row.priceBasis||"";
  return {
    ...fields,domestic:domestic===null?null:Boolean(domestic),currency:"INR",
    durationDays:row.days,durationNights:row.nights,priceInr,
    listPriceInr:price(listPricePaise),twoAdultTotalInr:price(twoAdultTotalPaise),
    pricePerPerson:/per person/i.test(basis)?priceInr:null,
    originalPricePerPerson:/per person/i.test(basis)?price(listPricePaise):null,
    pricePerNight:/per night/i.test(basis)?priceInr:null,
    pricePerAdult:/per adult/i.test(basis)?priceInr:null,
    pricePerSeat:/per seat/i.test(basis)?priceInr:null,
    from:row.origin,to:row.destination,fromCode:row.originCode,toCode:row.destinationCode,
    name:row.title,description:row.summary,sourceLabel:"MaujiTrip public listing",
    primaryTheme:extra.primaryTheme?.[0]??null,badgeOnly:extra.badgeOnly?extra.badgeOnly[0]==="true":null,
    taxStatus:extra.taxStatus?.[0]??null,twoAdultTotalBasis:extra.twoAdultTotalBasis?.[0]??null,
    placesSource:extra.placesSource?.[0]??null,resultsCount:extra.resultsCount?Number(extra.resultsCount[0]):null,
    discountPercent:extra.discountPercent?Number(extra.discountPercent[0]):null,
    capInr:extra.capPaise?Number(extra.capPaise[0])/100:null,flatInr:extra.flatPaise?Number(extra.flatPaise[0])/100:null,
    rating:extra.rating?Number(extra.rating[0]):null,reviewCount:extra.reviewCount?Number(extra.reviewCount[0]):null,
    freeCancellationBadge:extra.freeCancellationBadge?extra.freeCancellationBadge[0]==="true":null,
    themes:extra.themes??[],countries:extra.countries??[],places:extra.places??[],highlights:extra.highlights??[],
    inclusions:extra.inclusions??[],exclusions:extra.exclusions??[],
    amenities:extra.amenities??[],fields:extra.fields??[],options:extra.options??[],
    availability:"unverified",requiresQuote:true,itinerary,
    ...(row.kind==="flights"?{segments:[],flatSegments:[]}:{})
  };
}
export type Listing=ReturnType<typeof asListing>;


// This separately hosted demo reads a frozen, reviewed export. It has no
// HTTP import route, no supplier requests, and no shared account data.
const rows=(snapshot.rows as Item[]).map(asListing);
const packageRows=rows.filter(r=>r.kind==="packages");
const areaRows=rows.filter(r=>r.kind==="destinations");
const areaBySlug=new Map(areaRows.map(area=>[area.slug,area]));
const min=(p:Listing[])=>p.reduce<number|null>((a,x)=>x.priceInr===null?a:a===null?x.priceInr:Math.min(a,x.priceInr),null);
const categories: (Category & {href:string})[]=rows.filter(r=>r.kind==="categories").map(c=>{
 const related=packageRows.filter(p=>p.themes.includes(c.slug));
 return {id:c.slug,title:c.title,packagesCount:related.length,startingPrice:min(related),href:"/holidays/themes/"+c.slug};
});
const destinations:Destination[]=[...new Set(packageRows.flatMap(p=>p.destination?[p.destination]:[]))].map(name=>{
 const related=packageRows.filter(p=>p.destination===name);
 return {name,packagesCount:related.length,startingPrice:min(related)};
}).sort((a,b)=>b.packagesCount-a.packagesCount||a.name.localeCompare(b.name));
const info=snapshot.info as Info[];
const equals=(s:string|null,q:string)=>s?.toLowerCase()===q.toLowerCase();
const contains=(s:string|null,q:string)=>s?.toLowerCase().includes(q.toLowerCase());

export async function readCatalog(kind:CatalogKind,query:Query,full=false) {
 const found=rows.filter(i=>i.kind===kind
   && (!query.destination || [i.title,i.destination,i.city,...i.places,...i.countries].some(s=>contains(s,query.destination)) || i.kind==="packages"&&equals(i.country,query.destination))
   && (!query.from || contains(i.origin,query.from) || equals(i.fromCode,query.from))
   && (!query.to || contains(i.destination,query.to) || equals(i.toCode,query.to))
   && (!query.theme || i.themes.includes(query.theme)));
 const index=(query.page-1)*query.limit;
 const items=found.slice(index,index+query.limit).map(i=>full?i:{...i,itinerary:[],inclusions:[],exclusions:[]});
 return {ok:true,source:"maujitrip-public",liveAvailability:false,capturedAt:snapshot.capturedAt,total:found.length,count:items.length,page:query.page,limit:query.limit,items,categories:kind==="packages"?categories:[],destinations:kind==="packages"?destinations:[]};
}
export function readDestination(slug:string) {
 return areaBySlug.get(slug)??null;
}
export async function readPackage(slug:string) {
 if(!/^[a-z0-9][a-z0-9_-]{0,299}$/.test(slug))return null;
 return packageRows.find(r=>r.slug===slug)??null;
}
export async function readInfo(section:"faqs"|"policies"|"guides",limit=50) {
 return info.filter(i=>i.section===section).slice(0,limit);
}
export async function catalogResponse(req:Request,kind:CatalogKind) {
 const query=catalogQuery(Object.fromEntries(new URL(req.url).searchParams));
 const {items,...meta}=await readCatalog(kind,query,true);
 return json({...meta,[kind]:items,...(kind==="flights"?{topRoutes:items}:{}),...(kind==="hotels"?{discoverHotels:[]}:{})});
}
export async function readHomeCatalog() {
 const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
 return {
   featured:packageRows.slice(0,3).map(i=>({...i,itinerary:[]})),
   categories,destinations,
   flights:rows.filter((i):i is Listing & {origin:string;destination:string}=>i.kind==="flights"&&!!i.origin&&!!i.destination).map(({id,title,origin,destination,fromCode,toCode})=>({id,title,origin,destination,fromCode,toCode})),
   faqs:info.filter(i=>i.section==="faqs"&&i.body!==null).slice(0,6),
   offers:rows.filter(i=>i.kind==="offers"&&i.status==="advertised"&&!!i.expiresOn&&i.expiresOn>=today).slice(0,12).map(({id,title,category,summary,status,expiresOn})=>({id,title,category,summary,status,expiresOn})),
   areas:areaRows.map(({id,slug,title,domestic})=>({id,slug,title,domestic:domestic===null?null:domestic?1:0})),
 };
}
export type HomeCatalog=Awaited<ReturnType<typeof readHomeCatalog>>;
