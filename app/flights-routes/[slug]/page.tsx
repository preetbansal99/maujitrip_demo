import {notFound} from "next/navigation";
import Results from "../../flights/Results";
import {readHomeCatalog,type Params} from "@/lib/server/catalog";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import Link from "@/components/PageLink";
import "@/components/pixel-flight.css";

export const dynamic="force-dynamic";
export default async function RoutePage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<Params>}){
  const {slug}=await params;
  if(!["bangalore-to-delhi","bangalore-to-goa"].includes(slug))notFound();
  const from="BLR",to=slug.endsWith("goa")?"GOI":"DEL";
  const query=await searchParams;
  const data=await readHomeCatalog().catch(()=>null);
  if(!data?.flights.length||Object.keys(query).length)return <Results params={{...query,from,to}}/>;
  const destination=data.flights.find(f=>f.toCode===to)?.destination??(to==="GOI"?"Goa":"Delhi");
  const match=data.flights.find(f=>f.fromCode===from&&f.toCode===to);
  return <div className="flight-landing">
    <Header/>
    <main className="journeys">
      <Hero key={slug} home={false} initial={{from,to}} flights={data.flights}/>
      <section className="flight-corridor mt-width">
        <h2>Bangalore to {destination} Flights</h2>
        <h3>Bengaluru ({from}) to {destination} ({to})</h3>
        <p>{match?"This route is listed in the MaujiTrip catalogue.":"No matching listings in this snapshot."} Use the search above to plan your trip. Dates, seat availability and fares must be checked with your airline.</p>
        <div className="mt-4 flex gap-6 text-sm font-semibold underline"><Link href="/flights">Top flight routes</Link><Link href="/planner">Try the trip planner</Link></div>
      </section>
    </main>
    <Footer/>
  </div>;
}
