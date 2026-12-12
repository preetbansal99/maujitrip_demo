import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Clock, Hotel, MapPin, Users, Utensils } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { snapshotDate } from "@/components/CatalogResults";
import { journeyGallery,journeyParams,journeyPhoto,withPreferences } from "@/components/journeyData";
import JourneyHeart from "@/components/JourneyHeart";
import { TripPictures,TripSummary,TripItinerary } from "@/components/TripSummary";
import { readPackage,readCatalog,catalogQuery,type Params } from "@/lib/server/catalog";
import "@/app/holidays/[slug]/package-detail.css";

export const dynamic="force-dynamic";
type Props = {params: Promise<{slug:string}>; searchParams: Promise<Params>};
export default async function PackageDetailPage({params,searchParams}:Props) {
  const {slug}=await params;
  const [item,catalog]=await Promise.all([readPackage(slug),readCatalog("packages",catalogQuery({limit:"48"})).catch(()=>null)]);
  if (!item) notFound();
  const preferences=journeyParams(await searchParams);
  const pictures=journeyGallery(item.slug);
  const back=withPreferences("/holidays",preferences);
  const destinationHref=withPreferences("/holidays?destination="+encodeURIComponent(item.destination||""),preferences);
  const people=item.minTravellers && item.maxTravellers ? item.minTravellers+"–"+item.maxTravellers : item.minTravellers ? "Min "+item.minTravellers : item.maxTravellers ? "Max "+item.maxTravellers : "On request";
  const related=(catalog?.items||[]).filter(p=>p.slug!==slug).sort((a,b)=>Number(b.destination===item.destination)-Number(a.destination===item.destination)).slice(0,3);
  const facts=[
    {label:"Duration",value:item.days?item.days+" days"+(item.nights?" · "+item.nights+" nights":""):"On request",Icon:Clock},
    {label:"Group size",value:people,Icon:Users},
    {label:"Stay",value:item.hotelStars?item.hotelStars+" star hotel":item.nights?item.nights+" nights":"On request",Icon:Hotel},
    {label:"Meals",value:item.mealPlan||"Check inclusions",Icon:Utensils},
  ];
  return <div className="pkg-shell j-package">
    <Header/>
    <main className="journeys">
      <section className="j-trip-hero">
        <img alt="" fetchPriority="high" className="j-backdrop" src={pictures[0]}/>
        <div className="j-trip-title">
          <Link className="j-crumb" href={back}><ArrowLeft size={15}/> All trips</Link>
          <span className="j-country"><MapPin size={14}/>{item.country||item.countries.join(" · ")||item.destination}</span>
          <div><h1>{item.destination||item.title}</h1><p>{item.title}</p></div>
          <dl>{facts.map(({Icon,label,value})=><div key={label}>
            <dt><Icon size={14} aria-hidden="true"/>{label}</dt><dd>{value}</dd>
          </div>)}</dl>
        </div>
      </section>
      <div className="pkg-main">
        <div className="pkg-top">
          <section className="pkg-info">
            <p className="j-eyebrow">{item.primaryTheme||item.themes[0]||"Holiday"} · Overview</p>
            <h2>{item.title}</h2>
            {item.summary&&<p>{item.summary}</p>}
            {item.places.length>0&&<p><strong>Route:</strong> {item.places.join(" → ")}</p>}
            <div className="pkg-tags">{item.themes.map(tag=><Link href={withPreferences("/holidays/themes/"+encodeURIComponent(tag),preferences)} key={tag}>{tag.replaceAll("-"," ")}</Link>)}</div>
            {item.destination&&<p className="pkg-location"><MapPin/>{[item.destination,item.country].filter(Boolean).join(", ")}<Link href={destinationHref}>More packages</Link></p>}
            <p className="pkg-evidence">MaujiTrip public listing · {snapshotDate(item.capturedAt)}. Confirm dates, availability and final rates with the provider.</p>
            {item.note&&<p className="pkg-note">{item.note}</p>}
          </section>
          <TripSummary key={item.slug} item={item} preferences={preferences}/>
        </div>
        <TripItinerary key={"days-"+item.slug} item={item}/>
        <section className="j-gallery"><h2>In pictures</h2><TripPictures pictures={pictures}/></section>
        {related.length>0&&<section className="j-related"><h2>More journeys</h2>
          <div className="j-cards">{related.map(p=><article key={p.slug}>
            <Link href={withPreferences("/holidays/packages/"+p.slug,preferences)}>
              <div className="j-scene"><img src={journeyPhoto(p.slug)} alt="" loading="lazy"/></div>
              <h3>{p.title}<ArrowUpRight size={18}/></h3>
              <p>{p.destination}{p.days?" · "+p.days+" days":""}</p>
            </Link>
            <JourneyHeart title={p.title} slug={p.slug}/>
          </article>)}</div>
        </section>}
      </div>
    </main>
    <Footer/>
  </div>;
}
