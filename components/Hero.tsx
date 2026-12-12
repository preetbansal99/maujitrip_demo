"use client";

import JourneyIntro from "./JourneyIntro";
import Link from "@/components/PageLink";
import { ArrowLeftRight, Building, Bus, Plane, MapPin, Search, Umbrella, X } from "lucide-react";
import { useState } from "react";
import type { HomeCatalog } from "@/lib/server/catalog";
import { useHydrated, useSuggestedDate } from "@/lib/browser-defaults";
import { DateField,Party,type Values } from "./SearchControls";

const modes=[["Flight","/flights",Plane],["Hotel","/hotels",Building],["Bus","/bus",Bus],["Holiday","/holidays",Umbrella]] as const;
const fares=["Regular","Student","Armed Forces","Senior Citizen"];
// Labels are descriptive only; available routes and both IATA codes come from the active catalogue.
const airportNames:Record<string,string>={
  DEL:"Indira Gandhi International Airport", BOM:"Chhatrapati Shivaji International Airport",
  BLR:"Bengaluru International Airport", GOI:"Dabolim Goa International Airport",
  HYD:"Rajiv Gandhi International Airport", CCU:"Netaji Subhas Chandra Bose International Airport",
  DXB:"Dubai International Airport"
};
export default function Hero({flights,initial={},home=true,corridor}:Pick<HomeCatalog,"flights">&{
  initial?:Values;home?:boolean;corridor?:{origin:string;destination:string}
}) {
  const hydrated=useHydrated();
  const cities = new Set<string>();
  const airports=new Map<string,string>();
  for(const flight of flights){
    if(!flight.fromCode)cities.add(flight.origin);
    if(!flight.toCode)cities.add(flight.destination);
    if(flight.fromCode)airports.set(flight.fromCode,flight.origin);
    if(flight.toCode)airports.set(flight.toCode,flight.destination);
  }
  function findCode(city:string) {
    const key=city.trim().toLowerCase();
    if(key==="bangalore"||key==="bengaluru"||key==="blr"||key==="bangalore (blr)")return "BLR";
    return [...airports].find(([code,name])=>[name,code,name+" ("+code+")"].some(label=>label.toLowerCase()===key))?.[0];
  }
  function display(value:string){
    const code=findCode(value);
    return code&&airports.has(code)?(code==="BLR"?"Bangalore":airports.get(code))+" ("+code+")":value;
  }
  function airportKey(city:string) {return findCode(city)||city.trim().toLowerCase()}
  const hasPair = initial.from || initial.to;
  const [from,setFrom]=useState(display((hasPair ? initial.from : flights[0]?.origin)||""));
  const [to,setTo]=useState(display((hasPair ? initial.to : flights[0]?.destination)||""));
  const [round,setRound]=useState(initial.trip==="round");
  const [out,setOut]=useState(initial.departure||"");
  const [back,setBack]=useState(initial.return||"");
  const [error,setError]=useState("");
  const today=useSuggestedDate(0),departure=out||today;
  function field(city:string,setCity:(city:string)=>void,origin:boolean) {
    const code=findCode(city);
    const label=origin?"From":"To";
    const key=origin?"from":"to";
    return <div className="ticket-airport">
      <label className="ticket-field">
      <span>{label}</span>
      <input id={"airport-"+label} aria-label={label} name={hydrated?undefined:key} list="flight-options" maxLength={100} value={city}
        required placeholder="City or code" autoComplete="off" onFocus={e=>e.currentTarget.select()}
        onBlur={e=>setCity(display(e.target.value.trim()))}
        onChange={e=>{setCity(e.target.value);setError("")}}/>
      {hydrated&&<input type="hidden" name={key} value={code||city.trim()}/>}
      <small>{code?airportNames[code]||airports.get(code)||code:"City or airport code"}</small>
      </label>
      {city&&<button type="button" className="flight-clear" aria-label={"Clear "+label} onClick={e=>{
        const input=e.currentTarget.parentElement?.querySelector("input");
        setCity("");setError("");input?.focus();
      }}><X size={14} aria-hidden="true"/></button>}
    </div>;
  }
  return <section id="flight-search" className={home?"ticket-scene flight-hero flight-home":"ticket-scene flight-hero"} aria-label="Flight search">
    {home ? <div className="ticket-picture">
      <img alt="" src="/images/home-banner-1280.webp" width={1280} height={360}
        srcSet="/images/home-banner-720.webp 720w, /images/home-banner-1280.webp 1280w, /images/home-banner-1791.webp 1791w"
        sizes="100vw" fetchPriority="high"/>
      <div className="ticket-intro">
        <h1>{home?<>Where to <em>next?</em></>:<>Find a <em>flight route</em></>}</h1>
        <p><MapPin size={15} aria-hidden="true"/>Marina Bay, Singapore</p>
      </div>
    </div> : <JourneyIntro section="Flights" scene="flight"
      primary={corridor?.origin || "Find your"}
      secondary={corridor ? "to "+corridor.destination : "flight route"}
      deck="Choose your airports and dates. Check fares and availability with the airline." compact/>}
    <form action={home?"/flights":"/flights#ss-content"} method="get" className="mt-glass ticket" onSubmit={e=>{
      if(!from.trim()||!to.trim()||airportKey(from)===airportKey(to)){
        e.preventDefault();setError("Choose two different airports.");
      }
    }}>
      <div className="ticket-bar">
      <nav className="ticket-modes" aria-label="Search by service">
        {modes.map(([text,href,Icon])=><Link key={href} href={href} aria-current={text==="Flight"?"page":undefined}>
          <Icon size={18} strokeWidth={1.65} aria-hidden="true"/>{text}
        </Link>)}
      </nav>
      <fieldset className="ticket-types">
        <legend className="sr-only">Trip type</legend>
        {["One way","Round trip"].map((text,index)=><label key={text}>
          <input type="radio" name="trip" value={index?"round":"oneway"} checked={round===!!index} onChange={()=>setRound(!!index)}/>
          {text}
        </label>)}
      </fieldset>
      </div>
      <datalist id="flight-options">
        {[...airports].map(([code])=><option key={code} value={display(code)}>{code}</option>)}
        {[...cities].map(name=><option key={name} value={name}/>)}
      </datalist>
      <div className="ticket-line">
        <div className="ticket-pair">
          {field(from,setFrom,true)}
          <button type="button" className="mt-swap ticket-swap" aria-label="Swap airports" onClick={()=>{setFrom(to);setTo(from);setError("")}}><ArrowLeftRight aria-hidden="true" size={18}/></button>
          {field(to,setTo,false)}
        </div>
        <DateField label="Depart" name="departure" min={today} value={departure} onChange={v=>{setOut(v);if(back<v)setBack("")}}/>
        {round?<DateField label="Return" name="return" min={departure} value={back} onChange={setBack}/>:
          <button type="button" className="ticket-field flight-return" aria-label="Return: add a date for a round trip" onClick={()=>setRound(true)}>
            <span>Return</span>
            <strong>Add date</strong>
            <small>Round trip</small>
          </button>}
        <Party initial={initial}/>
        <button className="ticket-submit" type="submit"><Search size={18} aria-hidden="true"/>{home?"Search Flights":"Search"}</button>
      </div>
      {error&&<p role="alert" className="mt-1 text-sm font-semibold text-red-800">{error}</p>}
      <fieldset className="ticket-fares">
        <legend className="sr-only">Fare type</legend>
        {fares.map(f=><label key={f}><input type="radio" name="fare" value={f} defaultChecked={f===(fares.includes(initial.fare)?initial.fare:fares[0])}/>{f}</label>)}
      </fieldset>
    </form>
  </section>;
}
