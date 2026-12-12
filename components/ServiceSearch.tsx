"use client";
import {useRef,useState} from "react";
import Link from "@/components/PageLink";
import { ArrowLeftRight, Search } from "lucide-react";
import {useSuggestedDate} from "@/lib/browser-defaults";
import {DateField,Party,dateAfter,type Values} from "./SearchControls";
import {tripPhoto} from "./tripPhotos";

const stayTypes=["Hotels","Homes & Villas","Resorts","Apartments"];

export function HotelSearch({initial,examples}:{initial:Values;examples:string[]}) {
  const destination=useRef<HTMLInputElement>(null);
  const [stay,setStay]=useState(stayTypes.includes(initial.property)?initial.property:
    ["Villas","Homestays"].includes(initial.property)?"Homes & Villas":"Hotels");
  const today=useSuggestedDate(0);
  const [start,setStart]=useState(initial.checkin||"");
  const [end,setEnd]=useState(initial.checkout||"");
  const checkin=start||today;
  const next=dateAfter(checkin);
  return <section className="mt-hotels ticket-scene ticket-stays">
    <div className="ticket-picture">
      <img alt="" src="/images/trips/hotel-cover.webp" fetchPriority="high"/>
      <div className="ticket-intro"><h1>Find a place <em>to stay</em></h1></div>
    </div>
    <form className="ticket" action="/hotels" method="get" onSubmit={event=>{if(stay!=="Hotels")event.preventDefault()}}>
      <div className="ticket-bar">
        <div className="ticket-modes" role="group" aria-label="Property type">
          {stayTypes.map(type=><button key={type} type="button" aria-pressed={type===stay} onClick={()=>setStay(type)}>{type}</button>)}
        </div>
      </div>
      <div className="ticket-line">
      <input type="hidden" name="property" value={stay}/>
      <label className="ticket-field ticket-place"><span>Where</span><input ref={destination} type="search" name="destination" list="hotel-choices" defaultValue={initial.destination}
        required pattern=".*\S.*" onInvalid={event=>event.currentTarget.setCustomValidity("Enter a city or hotel name.")}
        onInput={event=>event.currentTarget.setCustomValidity("")}
        placeholder="City or hotel" maxLength={120} aria-label="City or hotel"/></label>
      <datalist id="hotel-choices">{examples.map(place=><option key={place} value={place}/>)}</datalist>
      <DateField min={today} value={checkin} name="checkin" label="Check-in" onChange={v=>{setStart(v);if(end<=v)setEnd("")}}/>
      <DateField min={next} value={end||next} name="checkout" label="Check-out" onChange={setEnd}/>
      <Party hotel initial={{...initial,adults:initial.adults||"2"}}/>
      {stay==="Hotels"?
        <button className="ticket-submit" aria-label="Search hotels" type="submit"><Search size={18} aria-hidden="true"/>Search</button>:
        <button className="ticket-submit" type="button" onClick={()=>{setStay("Hotels");destination.current?.focus()}}>Show hotels</button>}
      </div>
      <div role="status">{stay!=="Hotels"&&<p className="ticket-note">No {stay.toLowerCase()} in this catalogue. Switch to hotels to keep your dates and guests.</p>}</div>
    </form>
  </section>;
}

type BusRoute={origin:string;destination:string};
export function BusSearch({initial,examples,routes=[]}:{initial:Values;examples:string[];routes?:BusRoute[]}) {
  const suggested=initial.from||initial.to?null:routes.find(r=>r.origin==="Chennai"&&r.destination==="Hyderabad")||routes[0];
  const [from,setFrom]=useState(initial.from||suggested?.origin||"");
  const [to,setTo]=useState(initial.to||suggested?.destination||"");
  const [error,setError]=useState("");
  const [date,setDate]=useState(initial.departure||"");
  const today=useSuggestedDate(0);
  const departure=from.trim().toLowerCase();
  const starts=routes.length?[...new Set(routes.map(route=>route.origin))]:examples;
  const matches=routes.filter(route=>route.origin.toLowerCase()===departure);
  const arrivals=routes.length?[...new Set((matches.length?matches:routes).map(route=>route.destination))]:examples;
  return <><section className="mt-coach-search ticket-scene ticket-coach">
    <div className="ticket-picture">
      <img alt="" src="/images/trips/bus-cover.webp" fetchPriority="high"/>
      <div className="ticket-intro"><h1>India <em>by bus</em></h1></div>
    </div>
    <form action="/bus" method="get" className="ticket" onSubmit={event=>{
      if(!from.trim()||!to.trim()||from.trim().toLowerCase()===to.trim().toLowerCase()){
        event.preventDefault();setError("Choose different departure and arrival cities.");
      }
    }}>
      <datalist id="bus-departures">{starts.map(place=><option key={place} value={place}/>)}</datalist>
      <datalist id="bus-arrivals">{arrivals.filter(place=>place.toLowerCase()!==departure).map(place=><option key={place} value={place}/>)}</datalist>
      <div className="ticket-line">
      <div className="ticket-pair">
        <label className="ticket-field"><span>From</span><input required maxLength={120} list="bus-departures" name="from" placeholder="Departure city" value={from} onChange={e=>{setError("");setFrom(e.target.value)}}/><small>India</small></label>
        <button aria-label="Swap cities" className="mt-swap ticket-swap" type="button" onClick={()=>{setFrom(to);setTo(from);setError("")}}><ArrowLeftRight size={17}/></button>
        <label className="ticket-field"><span>To</span><input required maxLength={120} list="bus-arrivals" name="to" placeholder="Arrival city" value={to} onChange={e=>{setError("");setTo(e.target.value)}}/><small>India</small></label>
      </div>
      <DateField min={today} value={date||today} label="Travel Date" name="departure" onChange={setDate}/>
      <button className="ticket-submit" type="submit"><Search size={18} aria-hidden="true"/>Search Buses</button>
      </div>
      {error&&<p role="alert" className="mt-3 font-semibold text-red-800">{error}</p>}
    </form>
  </section>
  {!initial.from&&!initial.to&&starts.length>0&&routes.length>0&&Number(initial.page||1)===1&&
    <section className="mt-bus-hubs" aria-label="Top Bus Routes">
      <h2>Top Bus Routes</h2>
      <div>{starts.slice(0,9).map((origin,i)=>{
        const destinations=Array.from(new Set(routes.filter(route=>route.origin===origin).map(route=>route.destination)));
        const scene=["adventure","family","buses","beach","agra","heritage","hotel","pilgrimage","honeymoon"][i];
        return <Link href={"/bus?from="+encodeURIComponent(origin)} key={origin}>
          <img src={"/images/trips/"+scene+".webp"} width="64" height="64" loading="lazy" alt=""/>
          <span><b>{origin}</b><small>To: {destinations.slice(0,5).join(", ")}</small></span>
        </Link>;
      })}</div>
    </section>}
  </>;
}

import HolidayPortrait from "./HolidayPortrait";
import {ArrowUpRight as HolidayArrow} from "lucide-react";
type Theme={id:string;title:string;href:string;packagesCount:number};
export function HolidaySearch({initial,examples,choices}:{initial:Values;examples:string[];choices:Theme[]}) {
  const selected=choices.find(c=>c.id===initial.theme);
  const name=initial.destination||selected?.title||initial.theme;
  const chips=<nav className="hl-chips" aria-label="Holiday themes">
    {choices.map(c=><Link href={c.href} key={c.id} aria-current={selected?.id===c.id?"page":undefined}>{!name&&<img src={tripPhoto(c.id)} alt=""/>}{c.title}</Link>)}
  </nav>;
  if(name)return <section className="hl-banner" style={{backgroundImage:'linear-gradient(90deg,#130d08c9,#130d0860),url('+tripPhoto(selected?.id||name)+')'}}>
    <div>
      <nav aria-label="Breadcrumb"><Link href="/">Home</Link> › <Link href="/holidays">Holidays</Link> › <span>{name}</span></nav>
      <h1>{name}{initial.destination?" Holiday Packages":""}</h1>
      <p>{initial.destination?"Compare itineraries, trip lengths and listed prices.":"Explore destinations and see what’s included in each trip."}</p>
      {chips}
    </div>
  </section>;
  return <>
    <section className="hl-intro">
      <div>
        <div className="hl-search">
          <strong>Holiday packages</strong>
          <h1>Plan your next <em>getaway</em></h1>
          <p>Explore holiday packages across India and abroad, from beach breaks to mountain trails.</p>
          <form method="get" action="/holidays">
            <Search size={16} aria-hidden="true"/>
            <input autoComplete="off" name="destination" list="holiday-ideas" aria-label="Destination or name" placeholder="Where do you want to go?" defaultValue={initial.destination} maxLength={120}/>
            <datalist id="holiday-ideas">{examples.map(place=><option key={place} value={place}/>)}</datalist>
            <button aria-label="Search packages" type="submit">Search</button>
          </form>
          <small>Browse by theme</small>
          {chips}
        </div>
        <HolidayPortrait choices={choices}/>
      </div>
    </section>
    {choices.length>0&&<section aria-label="Holiday Category" className="hl-category">
      <h2>Holiday Category</h2>
      <p>Choose a theme to explore the trips that fit your plans</p>
      <div>{choices.map(c=><Link href={c.href} key={c.id}>
        <img loading="lazy" src={tripPhoto(c.id)} alt=""/>
        {c.packagesCount>0&&<b>{c.packagesCount} {c.packagesCount===1?"Trip":"Trips"}</b>}
        <span>{c.title}</span><i><HolidayArrow aria-hidden="true" size={16}/></i>
      </Link>)}</div>
    </section>}
  </>;
}
