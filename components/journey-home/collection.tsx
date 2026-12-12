"use client";

import { useState } from "react";
import { Compass, Heart, Landmark, MountainSnow, Palmtree, Sun, Trees, Users } from "lucide-react";
import Link from "@/components/PageLink";
import JourneyHeart from "@/components/JourneyHeart";

export type TripCard = {
  slug:string; title:string; destination:string; price:number|null;
  days:number|null; nights:number|null; themes:string[]; stops:string[]; image:string;
};

const interests = [
  {title:"Highlights",icon:Compass,match:()=>true},
  {title:"Beaches",icon:Palmtree,match:(item:TripCard)=>item.themes.includes("beach")||/goa|southeast/.test(item.slug)},
  {title:"Nature",icon:Trees,match:(item:TripCard)=>/kerala|manali|ranthambore|wildlife/.test(item.slug)},
  {title:"Culture",icon:Landmark,match:(item:TripCard)=>/rajasthan|jaisalmer|southeast/.test(item.slug)},
  {title:"Couples",icon:Heart,match:(item:TripCard)=>item.themes.includes("honeymoon")},
  {title:"Adventure",icon:MountainSnow,match:(item:TripCard)=>item.themes.includes("adventure")},
  {title:"Family",icon:Users,match:(item:TripCard)=>item.themes.includes("family")},
  {title:"Short trips",icon:Sun,match:(item:TripCard)=>(item.days??Infinity)<=4},
];
// Mix regions before showing additional journeys to the same destination.
function highlights(items:TripCard[]){
  const shown=new Set<string>();
  const first:TripCard[]=[],later:TripCard[]=[];
  for(const trip of items){
    (shown.has(trip.destination)?later:first).push(trip);
    shown.add(trip.destination);
  }
  return [...first,...later].slice(0,8);
}

export default function Collection({trips}:{trips:TripCard[]}) {
  const [active,setActive]=useState(0);
  const selection=active===0?highlights(trips):trips.filter(interests[active].match);
  return <section aria-labelledby="vh-cards-title" id="journeys">
    <nav className="vh-rail" aria-label="Filter journeys">
      {interests.map(({title,icon:Icon,match},i)=>trips.some(match)&&<button type="button" key={title}
        aria-pressed={active===i} onClick={event=>{setActive(i);event.currentTarget.scrollIntoView({block:"nearest",inline:"nearest"});}}>
        <Icon size={22} strokeWidth={1.65} aria-hidden="true"/>{title}
      </button>)}
    </nav>
    <div className="vh-collection-title" data-studio-reveal="collection">
      <div data-reveal-item="0"><h2 id="vh-cards-title">{active===0?"Our trip picks":interests[active].title}</h2>
        <p aria-live="polite">{selection.length} {selection.length===1?"journey":"journeys"} to explore</p>
      </div>
      <Link className="vh-pill vh-all" href="/holidays" data-reveal-item="1">View all <span><Compass size={19} aria-hidden="true"/></span></Link>
    </div>
    <div className="vh-grid">
      {selection.map(trip=><article className="vh-card" key={trip.slug}>
        <Link href={"/holidays/packages/"+encodeURIComponent(trip.slug)}>
          <div className="vh-scenery">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img width={640} height={480} src={trip.image} loading="lazy" decoding="async" alt=""/>
            <span>{trip.destination}</span>
          </div>
          <p className="vh-stops">{trip.stops.join(" · ")||trip.destination}</p>
          <h3>{trip.title}</h3>
          <p className="vh-card-meta"><span>{trip.days} days · {trip.nights} nights</span>
            {trip.price!==null&&<span>From <b>₹{trip.price.toLocaleString("en-IN")}</b> / person</span>}
          </p>
        </Link>
        <JourneyHeart slug={trip.slug} title={trip.title}/>
      </article>)}
    </div>
    <div className="vh-note"><small>Prices are indicative. Check dates and inclusions before booking.</small>
      <Link href="/holidays?saved=1">View favourites</Link>
    </div>
  </section>;
}
