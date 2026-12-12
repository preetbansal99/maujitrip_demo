import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StudioScrollReveal from "@/components/StudioScrollReveal";
import Link from "@/components/PageLink";
import { Compass, Heart, Map as MapIcon, Route } from "lucide-react";
import { readCatalog, catalogQuery, type Listing } from "@/lib/server/catalog";
import { journeyPhoto } from "@/components/journeyData";
import Collection from "@/components/journey-home/collection";
import Feature from "@/components/journey-home/feature";
import JourneySearch from "@/components/journey-home/search";
import "@/components/journey-home/home.css";

export const dynamic = "force-dynamic";

function toCard(item:Listing) {
  const destination=item.destination??"";
  return {
    slug:item.slug, title:item.title, destination, price:item.pricePerPerson,
    days:item.days, nights:item.nights, themes:item.themes,
    stops:item.places.slice(0,3), image:journeyPhoto(item.slug),
  };
}
const benefits=[
  {icon:Compass,heading:"Browse by interest",text:"Find a trip that fits"},
  {icon:Heart,heading:"Keep a shortlist",text:"Save trips on this device"},
  {icon:MapIcon,heading:"Know the route",text:"See the stops day by day"},
  {icon:Route,heading:"Make it yours",text:"Plan at your own pace"},
];

export default async function HomePage(){
  const catalog=await readCatalog("packages",catalogQuery({limit:"48"})).catch(()=>null);
  const places=(catalog?.destinations??[]).map(p=>({...p,image:journeyPhoto(p.name)}));
  const trips=(catalog?.items??[]).map(toCard);
  return <>
    <Header/>
    <main className="vh-home">
      <StudioScrollReveal/>
      <section className="vh-hero" aria-labelledby="vh-title">
        <div className="vh-view" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img width={1774} height={887} fetchPriority="high" alt="" src="/images/journey/train.webp"/>
        </div>
        <p className="vh-badge vh-enter">Curated journeys from India</p>
        <h1 id="vh-title" className="vh-enter">Find a journey <span>worth the detour</span></h1>
        <p className="vh-intro vh-enter">From India’s hill towns to the islands of Southeast Asia.</p>
        <div className="vh-enter vh-bar"><JourneySearch places={places} trips={trips.slice(0,8)}/></div>
      </section>
      <div className="vh-inner">
        {trips.length?<Collection trips={trips}/>:<p className="vh-message">We couldn’t load the journeys. <Link href="/holidays">Try the catalogue</Link> or <Link href="/planner">plan your trip</Link>.</p>}
        <ul className="vh-benefits" data-studio-reveal="benefits">{benefits.map(({icon:Icon,heading,text}, index)=><li key={heading} data-reveal-item={index}>
          <span><Icon size={21} aria-hidden="true"/></span><div><strong>{heading}</strong><small>{text}</small></div>
        </li>)}</ul>
      </div>
      <Feature/>
      <section className="vh-inner vh-notes">
        <div data-studio-reveal="editorial"><h2 data-reveal-item="0">Start with a place. <span>Take it from there.</span></h2></div>
        <article>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Green slopes and tea fields in Munnar" loading="lazy" width={700} height={500} src="/images/journeys/munnar.webp"/>
          <div data-studio-reveal="story"><p className="vh-badge" data-reveal-item="0">The trip planner</p><h3 data-reveal-item="1">Go at your own pace</h3>
            <p data-reveal-item="2">Three days in the hills or a fortnight by the sea? Tell us who’s coming and what you’d like to do. Get a day-by-day plan you can change.</p>
            <Link className="vh-pill" href="/planner" data-reveal-item="3">Plan my trip</Link></div>
        </article>
        <article>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Mountain landscape in Kashmir" loading="lazy" width={700} height={500} src="/images/journeys/kashmir.webp"/>
          <div data-studio-reveal="story"><p className="vh-badge" data-reveal-item="0">Travel journal</p><h3 data-reveal-item="1">Notes for the road</h3>
            <p data-reveal-item="2">From choosing a warm place to stay in Kashmir to leaving room for a change of plans, our guides cover the little details that shape a trip.</p>
            <Link className="vh-pill" href="/blog" data-reveal-item="3">Read the guides</Link></div>
        </article>
      </section>
      <section className="vh-breathe">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/shell/valley.webp" loading="lazy" width={1200} height={720} alt=""/>
        <div className="vh-breathe-copy" data-studio-reveal="landscape">
          <p className="vh-badge" data-reveal-item="0">MaujiTrip</p><h2 data-reveal-item="1">Leave room for <br/>a little wandering.</h2>
          <Link href="/holidays" className="vh-pill" data-reveal-item="2">Find a journey</Link>
        </div>
      </section>
      <section className="vh-inner vh-questions">
        <div data-studio-reveal="faq"><h2 data-reveal-item="0">Before you <span>set off</span></h2><Link className="vh-pill" href="/planner" data-reveal-item="1">Plan my trip</Link></div>
        <div>{[
          ["Can I build my own itinerary?","Yes. Open the trip planner and tell it where you’d like to go, for how long, and who’s joining you. You can set a budget or leave it open."],
          ["Do I need to choose dates now?","No. Search without dates to see all the journeys. The dates you enter help you plan, but don’t check live availability."],
          ["What’s included in the price?","Open a journey to check which stays, transfers and activities are listed. Prices are indicative, not live quotes."],
          ["Where do my favourites go?","Tap the heart on any journey. It stays in your saved journeys on this browser until you remove it or clear your site data."],
          ["Can I book here?","This preview is for planning only. It doesn’t reserve seats or rooms, or collect any payment."],
        ].map(([q,a])=><details name="planning" key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>
    </main>
    <Footer/>
  </>;
}
