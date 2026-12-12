import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, Hotel, MapPin, Users, Utensils } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { snapshotDate } from "@/components/CatalogResults";
import {tripPhoto} from "@/components/tripPhotos";
import {TripPictures,TripSummary,TripItinerary} from "@/components/TripSummary";
import { readPackage } from "@/lib/server/catalog";
import "@/app/holidays/[slug]/package-detail.css";

export const dynamic="force-dynamic";

export default async function PackageDetailPage({params}:{params:Promise<{slug:string}>}){
  const item=await readPackage((await params).slug);
  if (!item) notFound();
  const coastal=/goa|kerala|asia|dubai/i.test(item.destination||"");
  const sceneOrder=coastal?["beach","family","hotel","honeymoon","buses","adventure"]:["heritage","pilgrimage","hotel","agra","buses","adventure"];
  const pictures=Array.from(new Set([item.destination||item.slug,...sceneOrder].map(tripPhoto))).slice(0,6);
  const destinationHref="/holidays?destination="+encodeURIComponent(item.destination||"");
  const people=item.minTravellers && item.maxTravellers ? item.minTravellers+"–"+item.maxTravellers : item.minTravellers ? "Min "+item.minTravellers : item.maxTravellers ? "Max "+item.maxTravellers : "";
  return <div className="pkg-shell">
    <Header/>
    <main className="pkg-main">
      <nav className="pkg-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><ChevronRight/><Link href="/holidays">Holidays</Link>
        {item.destination&&<><ChevronRight/><Link href={destinationHref}>{item.destination}</Link></>}
        <ChevronRight/><b aria-current="page">{item.title}</b>
      </nav>
      <div className="pkg-head">
        <p className="pkg-theme">{item.primaryTheme||item.themes[0]||"Holiday"}</p>
        <h1>{item.title}</h1>
      </div>
      <div className="pkg-top">
        <TripPictures pictures={pictures}/>
        <TripSummary key={item.slug} item={item}/>
      </div>
      <section className="pkg-info">
        {item.summary&&<p>{item.summary}</p>}
        <div className="pkg-facts">
          {item.nights!=null&&item.days!=null&&<span><Clock/>{item.nights}N / {item.days}D</span>}
          {item.hotelStars&&<span><Hotel/>{item.hotelStars} Star Hotel</span>}
          {item.mealPlan&&<span><Utensils/>{item.mealPlan}</span>}
          {people&&<span><Users/>{people} travellers</span>}
        </div>
        <div className="pkg-tags">{item.themes.map(tag=><Link href={"/holidays/themes/"+encodeURIComponent(tag)} key={tag}>{tag.replaceAll("-"," ")}</Link>)}</div>
        {item.destination&&<p className="pkg-location"><MapPin/>{[item.destination,item.country].filter(Boolean).join(", ")}<Link href={destinationHref}>More packages</Link></p>}
        {item.places.length>0&&<p><strong>Route:</strong> {item.places.join(" → ")}</p>}
        <p className="pkg-evidence">MaujiTrip public listing · {snapshotDate(item.capturedAt)}. Confirm dates, availability and final rates with the provider.</p>
        {item.note&&<p className="pkg-note">{item.note}</p>}
      </section>
      <TripItinerary key={"days-"+item.slug} item={item}/>
    </main>
    <Footer/>
  </div>;
}
