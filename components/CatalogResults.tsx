import Link from "@/components/PageLink";
import { ArrowRight, MapPin } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Hero from "./Hero";
import {BusSearch,HotelSearch,HolidaySearch} from "./ServiceSearch";
import PackageGrid from "./PackageGrid";
import {journeyParams,journeyPhoto} from "./journeyData";
import JourneyIntro from "./JourneyIntro";
import {catalogQuery,readCatalog,type Listing,type Params,type TravelKind} from "@/lib/server/catalog";

const sections = {
  packages: {path:"/holidays",title:"Holiday packages",unit:"package",hint:"Browse listed trips by destination, place or theme."},
  hotels: {path:"/hotels",title:"Hotels and stays",unit:"listing",hint:"Listed properties and destinations only. Room availability needs a fresh search."},
  flights: {path:"/flights",title:"Flight routes",unit:"route",hint:"Routes for planning. Check fares and schedules for your dates on MaujiTrip."},
  buses: {path:"/bus",title:"Bus routes",unit:"route",hint:"Check the operator, departure time and seats on MaujiTrip for your date."},
  activities: {path:"/activities",title:"Activities",unit:"activity",hint:"Check dates, fees and availability with the provider."},
} as const;

export function rupees(amount:number){
  return "₹"+amount.toLocaleString("en-IN",{maximumFractionDigits:2});
}
export function snapshotDate(timestamp:string){
  return new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}).format(new Date(timestamp));
}
export function duration(item:Listing){
  return [item.days&&item.days+" day"+(item.days===1?"":"s"),item.nights!=null&&item.nights+" night"+(item.nights===1?"":"s")].filter(Boolean).join(" / ");
}
export function CatalogCard({item}:{item:Listing}){
  const isTrip=item.kind==="packages";
  const subtitle=duration(item)||item.category||item.city||item.destination;
  const line=item.places.length ? item.places.slice(0,5).join(" → ")+(item.places.length>5?" …":"") : item.summary;
  return <article className="j-service-card rounded-2xl bg-white border border-[#023341]/15 p-5 flex flex-col gap-3 min-w-0 overflow-hidden hover:shadow-lg transition-shadow">
    {item.kind==="hotels"&&<figure>
      <img loading="lazy" src={journeyPhoto(item.city||item.destination||item.slug)} alt="" />
      <figcaption>{item.city||item.destination||"Destination"} · illustrative</figcaption>
    </figure>}
    {isTrip&&<Link tabIndex={-1} aria-hidden="true" href={"/holidays/packages/"+item.slug} className="-m-5 mb-0 block overflow-hidden">
      <img className="w-full object-cover aspect-[1.8] hover:scale-105 transition-transform duration-300" loading="lazy" alt="" src={journeyPhoto(item.slug)}/>
    </Link>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#a83200]">
      {isTrip&&item.destination&&<span className="inline-flex items-center gap-1"><MapPin size={16} aria-hidden="true"/>{item.destination}</span>}
      {subtitle&&<span>{subtitle}</span>}
    </div>
    <h2 className="font-display text-xl font-bold leading-tight text-[#023341]">{item.title}</h2>
    {line&&<p className="text-sm leading-relaxed text-gray-700">{line}</p>}
    {item.kind==="hotels"&&<>
      {item.rating!=null&&<p className="text-sm text-gray-700">Listed rating: {item.rating}/5{item.reviewCount!=null?" · "+item.reviewCount+" reviews":""}</p>}
      {!!item.amenities.length&&<p className="text-sm text-gray-700">{item.amenities.join(" · ")}</p>}
      {item.taxNote&&<p className="text-sm text-gray-700">{item.taxNote}</p>}
    </>}
    <div className="mt-auto pt-3 flex flex-wrap items-end justify-between gap-3">
      {item.priceInr!=null
        ?<div><span className="block text-xs font-medium text-gray-600">{item.priceBasis||"Published amount"}</span>
          <strong className="font-display text-xl font-bold text-[#023341]">{rupees(item.priceInr)}</strong></div>
        :<span className="text-sm text-gray-600">Current rate not connected</span>}
      {isTrip?<Link href={"/holidays/packages/"+item.slug} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#023341] px-4 py-2 text-sm font-bold text-white hover:bg-[#a83200]">
          View package <ArrowRight size={15} aria-hidden="true"/></Link>
        :<span className="text-sm text-gray-600">Not a live quote</span>}
    </div>
  </article>;
}

// Send just the facts used for comparison, not the whole day-by-day itinerary
// or a second, serialized React tree for each package.
export function packageRow(item: Listing) {
  return {
    slug:item.slug, title:item.title, price:item.priceInr, priceBasis:item.priceBasis,
    nights:item.nights, days:item.days, location:item.destination || "",
    inclusions:item.inclusions, summary:item.summary, places:item.places,
  };
}

type FlightListings=Awaited<ReturnType<typeof readCatalog>>|null;

function FlightLeg({label,from,to,results}:{label:"Outbound"|"Return";from:string;to:string;results:FlightListings}){
  return <section aria-label={label} className="min-w-0">
    <h3 className="mb-3 font-bold text-[#023341] break-words">{label} · {from} → {to}</h3>
    {results?.capturedAt&&results.items.length>0
      ? <div className="grid gap-3">{results.items.map(item=><CatalogCard key={item.id} item={item}/>)}</div>
      : <p role="status" className="rounded-2xl bg-white p-5 text-gray-700">
        {!results?"The catalogue is temporarily unavailable.":!results.capturedAt?"The catalogue hasn’t been imported yet.":
          label+" route not listed in this snapshot."}
      </p>}
  </section>;
}

export default async function CatalogResults({kind,params}:{kind:TravelKind;params:Params}){
  const query=catalogQuery(params);
  // Direct links may use the old city name instead of the airport code.
  if(kind==="flights"){
    for(const key of ["from","to"] as const){
      if(/^(bangalore|bengaluru)$/i.test(query[key]))query[key]="BLR";
    }
  }
  const roundTrip=kind==="flights"&&params.trip==="round"&&Boolean(query.from&&query.to);
  const outbound=roundTrip?catalogQuery({from:query.from,to:query.to,limit:"48"}):query;
  const {path,title,hint}=sections[kind];
  const initial:Record<string,string>={...query, page:String(query.page),limit:String(query.limit)};
  for(const key of ["trip","departure","return","adults","children","infants","fare","cabin","property","checkin","checkout","rooms"]) {
    const value=params[key];
    if(typeof value==="string" && (!["checkin","checkout","departure","return"].includes(key)||/^\d{4}-\d{2}-\d{2}$/.test(value))) initial[key]=value.slice(0,80);
  }
  if(kind==="packages") Object.assign(initial,journeyParams(params));
  const formKey=JSON.stringify(initial);
  const all=kind==="packages"||kind==="activities"?null:readCatalog(kind,catalogQuery({limit:"48"})).catch(()=>null);
  const [data,options,inbound]=await Promise.all([
    readCatalog(kind,outbound,kind==="packages").catch(()=>null),all,
    roundTrip?readCatalog("flights",{...outbound,from:query.to,to:query.from}).catch(()=>null):null
  ]);
  const flights=(options?.items||[]).flatMap(item=>item.origin&&item.destination?[{
    id:item.id,title:item.title,origin:item.origin,destination:item.destination,fromCode:item.originCode,toCode:item.destinationCode
  }]:[]);
  const examples=Array.from(new Set((options?.items||[]).flatMap(item=>kind==="buses"?[item.origin,item.destination]:[item.destination,item.city,item.title]).filter(x=>x!=null)));
  const hasFilter=Boolean(query.destination||query.from||query.to||query.theme||query.page>1);
  const pageUrl=(page:number)=>{
    const search=new URLSearchParams();
    for(const [key,value] of Object.entries({...initial,page})) if(value) search.set(key,String(value));
    return path+"?"+search;
  };
  return <div className="min-h-screen flex flex-col bg-[#f7f8f9] text-[#1f2937]">
    <Header/>
    <main className="flex-1 journeys">
      {kind==="flights"?<Hero key={formKey} home={false} initial={initial} flights={flights}/>:
        kind==="hotels"?<HotelSearch key={formKey} initial={initial} examples={examples}/>:
        kind==="buses"?<BusSearch key={formKey} initial={initial} examples={examples} routes={flights}/>:
        kind==="packages"?<HolidaySearch key={formKey} initial={initial} examples={data?.destinations.map(x=>x.name)||[]} choices={data?.categories||[]}/>:
        <JourneyIntro primary="Local" secondary="experiences" scene="bali" section="Experiences" deck="Find an activity and see which trip includes it."/>}
      <section className="mt-width py-8 j-results" aria-label={title}>
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <div className="max-w-3xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">{kind==="packages"&&query.destination?"Trips to "+query.destination:title}</h2>
            <p className="mt-2 text-sm text-slate-700">{hint}</p>
            {data?.capturedAt&&<p className="mt-1 text-sm text-slate-700">MaujiTrip listings as of {snapshotDate(data.capturedAt)}. Not live availability.</p>}
            {["hotels","flights","buses"].includes(kind)&&hasFilter&&<p className="mt-2 text-sm text-slate-700">Results match the location only. Dates, class and party size are for planning, not verified availability.</p>}
          </div>
          <div className="flex gap-4 items-center">
            {hasFilter&&<Link href={path} className="font-semibold underline text-sm">Clear filters</Link>}
            <Link href={kind==="packages"&&query.destination?"/planner?destination="+encodeURIComponent(query.destination):"/planner"} className="inline-flex items-center gap-2 rounded-full border border-[#023341] py-3 px-5 font-bold text-sm hover:bg-white">Try the trip planner <ArrowRight size={17}/></Link>
          </div>
        </div>
        {kind==="buses"&&<nav aria-label="Top departure cities" className="mt-choices mt-5">
          {[...new Set(flights.map(item=>item.origin))].map(city=><Link key={city} href={"/bus?from="+encodeURIComponent(city)} aria-current={city===query.from?"page":undefined}>{city}</Link>)}
        </nav>}
      {roundTrip?<div className="mt-6 grid gap-5 md:grid-cols-2">
        <FlightLeg label="Outbound" from={query.from} to={query.to} results={data}/>
        <FlightLeg label="Return" from={query.to} to={query.from} results={inbound}/>
      </div>:!data||!data.capturedAt||data.items.length===0?<section role="status" className="mt-6 rounded-2xl bg-white p-6">
        <p className="text-lg font-semibold text-[#023341]">{!data?"The catalogue is temporarily unavailable.":!data.capturedAt?"The catalogue hasn’t been imported yet.":hasFilter?"No matching listings in this snapshot.":"No public listings were available for this section."}</p>
        <p className="mt-2 text-gray-600">For live availability and prices, check with the provider directly.</p>
        {kind!=="packages"&&<Link href="/holidays" className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#a83200] underline">Browse published packages</Link>}
      </section>:<>
        {kind==="packages"?<PackageGrid preferences={journeyParams(params)} saved={params.saved==="1"} key={formKey} rows={data.items.map(packageRow)}/>:<>
          <p className="mt-6 text-sm text-gray-700">{data.total} {data.total===1?"result":"results"}</p>
          <div className="j-service-grid mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.items.map(item=><CatalogCard key={item.id} item={item}/>)}
          </div>
        </>}
        {data.total>query.limit&&<nav aria-label="Results" className="flex items-center justify-center gap-5 mt-7">
          {query.page>1&&<Link className="py-3 font-bold underline" href={pageUrl(query.page-1)}>Previous</Link>}
          <span>Page {query.page} of {Math.ceil(data.total/query.limit)}</span>
          {query.page*query.limit<data.total&&<Link className="py-3 font-bold underline" href={pageUrl(query.page+1)}>Next</Link>}
        </nav>}
      </>}
      </section>
    </main>
    <Footer/>
  </div>;
}
