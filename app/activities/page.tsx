import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JourneyIntro from "@/components/JourneyIntro";
import JourneyHeart from "@/components/JourneyHeart";
import Link from "@/components/PageLink";
import {journeyPhoto} from "@/components/journeyData";
import {readCatalog,catalogQuery} from "@/lib/server/catalog";
import CatalogResults, {snapshotDate} from "@/components/CatalogResults";
import {ArrowUpRight} from "lucide-react";
import Experiences from "./Experiences";

export const dynamic="force-dynamic";
export default async function Page() {
  const catalogue=await readCatalog("packages",catalogQuery({limit:"48"}),true).catch(()=>null);
  if(!catalogue?.items.length)return <CatalogResults kind="activities" params={{}}/>;
  // There are no standalone activity listings. Only sell the idea, never a ticket.
  const activities=catalogue.items.flatMap(item=>{
    const title=item.inclusions.find(value=>/houseboat|camel ride|river cruise|safari|jeep|sightseeing cab|dhow|cable car|candlelit/i.test(value));
    return title?[{title,slug:item.slug,packageName:item.title,place:item.destination,days:item.days,photo:journeyPhoto(item.slug)}]:[];
  });
  const featured=["Goa","Rajasthan","Kerala"].flatMap(place=>activities.filter(x=>x.place===place).slice(0,1));
  const more=activities.filter(x=>!featured.includes(x));
  return <>
    <Header/>
    <main className="journeys">
      <JourneyIntro primary="Local" secondary="experiences" scene="bali" section="Experiences" deck="Find something you’d love to do, then see which trip includes it.">
        <Link href="#ideas" className="j-cta">Find an experience</Link>
      </JourneyIntro>
      <section id="ideas" className="j-wrap j-experiences">
        <h2>On the itinerary</h2>
        {featured.length>0&&<Experiences cards={featured}/>}
        <h2>More to explore</h2>
        <p>These activities belong to holiday packages, not separate tickets.</p>
        <div className="j-cards">{more.map(item=><article key={item.slug}>
          <Link href={"/holidays/packages/"+item.slug}>
            <div className="j-scene"><img src={item.photo} loading="lazy" alt=""/></div>
            <h3>{item.title}<ArrowUpRight size={18}/></h3>
            <p>{item.place} · {item.days} days</p>
          </Link>
          <JourneyHeart title={item.packageName} slug={item.slug}/>
        </article>)}</div>
        <h2>Before you go</h2>
        <ol>{["Pick an activity","Read the day plan","Check what’s included","Confirm with the operator"].map((text,index)=><li key={text}><span>0{index+1}</span>{text}</li>)}</ol>
        <details><summary>Can I book an activity on its own?</summary><p>No. Open the trip to see what’s included and ask your travel provider about separate tickets.</p></details>
        <details><summary>Does the price include entry fees?</summary><p>That varies by itinerary. Check Inclusions &amp; Exclusions for the specific trip before making plans.</p></details>
        <details><summary>Are activities guaranteed?</summary><p>No. The catalogue reflects listings from {snapshotDate(catalogue.capturedAt)}. Weather, access and availability may change.</p></details>
        <Link className="j-cta" href="/planner">Plan my trip</Link>
      </section>
    </main>
    <Footer/>
  </>;
}
