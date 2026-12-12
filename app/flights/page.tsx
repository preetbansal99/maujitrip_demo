import Results from "./Results";
import {readHomeCatalog,readInfo,type Params} from "@/lib/server/catalog";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {journeyPhoto} from "@/components/journeyData";
import Hero from "@/components/Hero";
import TopRoutes from "@/components/TopRoutes";
import Link from "@/components/PageLink";
import {ArrowUpRight, Info} from "lucide-react";
import {snapshotDate} from "@/components/CatalogResults";
import "@/components/pixel-flight.css";

export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Params>}){
  const params=await searchParams;
  if(Object.keys(params).some(key=>params[key]))return <Results params={params}/>;
  const data=await readHomeCatalog().catch(()=>null);
  if(!data?.flights.length)return <Results params={{}}/>;
  const faqs=(await readInfo("faqs")).filter(faq=>faq.category==="flight"&&faq.body);
  const cities=new Set<string>();
  const routes=data.flights.filter(r=>{
    if(cities.has(r.destination))return false;
    cities.add(r.destination);
    return true;
  }).slice(0,4);
  const stamp=faqs[0]?.capturedAt??data.featured[0]?.capturedAt;
  return <div className="flight-landing">
    <Header/>
    <main className="journeys">
      <Hero home={false} flights={data.flights}/>
      <TopRoutes flights={data.flights}/>
      <section className="flight-more mt-width" aria-label="Flight planning">
        <h2>Find <span>flight routes</span> for your next trip.</h2>
        <div className="flight-inspiration">
          {routes.map(r=><Link key={r.id} href={"/flights?"+new URLSearchParams({from:r.fromCode||r.origin,to:r.toCode||r.destination})}>
            <img loading="lazy" alt="" src={journeyPhoto(r.destination)}/>
            <span>{r.title} <ArrowUpRight size={18}/></span>
          </Link>)}
        </div>
        <div className="flight-counts">
          <img loading="lazy" alt="" src="/images/journeys/flight.webp"/>
          <div><b>{data.flights.length}</b>Published routes</div>
          <div><b>{cities.size}</b>Destinations</div>
          <div><b>{new Set(data.flights.map(f=>f.origin)).size}</b>Departure cities</div>
          <Link href="/planner">Try the trip planner <ArrowUpRight size={17}/></Link>
        </div>
        <details className="flight-notice"><summary><Info size={20}/> Check the latest flight guidelines before you travel. <span>Read more</span></summary>
          <p>Check photo ID requirements, permitted baggage and check-in times with your airline. Confirm passport and visa requirements for international travel before finalising an itinerary.</p>
        </details>
        {faqs.length>0&&<><h2>Flight Booking FAQs</h2>
          {faqs.map((item,i)=><details key={item.slug} open={i===0} name="flight-faq">
            <summary>{item.heading}</summary><p>{item.body}</p>
          </details>)}</>}
        <p className="mt-6 text-sm text-slate-600">MaujiTrip public listings{stamp&&" as of "+snapshotDate(stamp)}. Check fares and availability with the airline. This demo doesn’t sell tickets.</p>
      </section>
    </main>
    <Footer/>
  </div>;
}
