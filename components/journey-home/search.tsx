"use client";

import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Globe2, Minus, Plus, Search, X } from "lucide-react";
import Link from "@/components/PageLink";
import type { TripCard } from "./collection";
import type { DateRange } from "react-day-picker";

const Calendar = lazy(() => import("./calendar"));

type Place = { name: string; packagesCount: number; startingPrice: number | null; image: string };
type Panel = "place" | "date" | "party" | "preview" | null;
const dateLabel = (day: Date) => day.toLocaleDateString("en-GB", {day:"numeric", month:"short"});
// Use local calendar values, never UTC conversions of a traveller's midnight.
const iso = (day: Date) => [day.getFullYear(), String(day.getMonth()+1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-");

function Guests({ label, description, count, min, max, onChange }:{
  label:string; description:string; count:number; min:number; max:number; onChange:(count:number)=>void;
}) {
  return <div className="vh-count">
    <div><strong>{label}</strong><small>{description}</small></div>
    <button type="button" disabled={count<=min} onClick={()=>onChange(count-1)} aria-label={"Fewer "+label.toLowerCase()}><Minus size={17}/></button>
    <output aria-label={label}>{count}</output>
    <button type="button" disabled={count>=max} onClick={()=>onChange(count+1)} aria-label={"More "+label.toLowerCase()}><Plus size={17}/></button>
  </div>;
}

export default function JourneySearch({ places, trips }:{ places: Place[]; trips: TripCard[] }) {
  const form=useRef<HTMLFormElement>(null);
  const where=useRef<HTMLInputElement>(null);
  const when=useRef<HTMLButtonElement>(null);
  const who=useRef<HTMLButtonElement>(null);
  const submit=useRef<HTMLButtonElement>(null);
  const [panel,setPanel]=useState<Panel>(null);
  const [place,setPlace]=useState("");
  const [range,setRange]=useState<DateRange>();
  const [flex,setFlex]=useState(0);
  const [adults,setAdults]=useState(2);
  const [children,setChildren]=useState(0);
  const typed=place.trim().toLowerCase();
  const options=places.filter(p=>p.name.toLowerCase().includes(typed));
  const dates=range?.from ? dateLabel(range.from)+(range.to?" – "+dateLabel(range.to):"")+(flex?" ±"+flex+"d":"") : "Add dates";
  useEffect(()=>{
    if(!panel)return;
    function outside(event:Event) {
      if(event.target instanceof Node&&!form.current?.contains(event.target))setPanel(null);
    }
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    return ()=>{ document.removeEventListener("pointerdown",outside); document.removeEventListener("focusin",outside); };
  },[panel]);
  function close(next?: "date" | "party") {
    const focus=panel==="preview"?submit:(next??panel)==="date"?when:((next??panel)==="party"?who:where);
    focus.current?.focus({preventScroll:true});
    setPanel(next??null);
  }
  const selectPlace=(name:string)=>{ setPlace(name); close(); };
  const dismiss=<button className="vh-dismiss" type="button" onClick={()=>close()} aria-label="Close"><X size={17}/></button>;
  return <form action="/holidays" method="get" ref={form} className="vh-search" aria-label="Search journeys"
    onSubmit={event=>{
      // Keep selected searches as a real GET navigation. A blank search previews
      // available journeys, with an explicit link to the full catalogue.
      if(!typed&&!range?.from&&adults===2&&!children&&trips.length&&panel!=="preview"&&panel!=="party"){
        event.preventDefault();
        setPanel("preview");
        requestAnimationFrame(()=>form.current?.querySelector<HTMLButtonElement>(".vh-preview .vh-dismiss")?.focus({preventScroll:true}));
      }
    }}
    onKeyDown={event=>{ if(event.key==="Escape"&&panel){event.preventDefault(); close();} }}>
    <label className="vh-field vh-place" data-active={panel==="place"}>
      <strong>Where</strong>
      <input name="destination" ref={where} placeholder="Search destinations" value={place} maxLength={100}
        autoComplete="off" onChange={event=>{setPlace(event.target.value);setPanel("place");}}
        onFocus={event=>{event.currentTarget.select();setPanel("place");}} onClick={()=>setPanel("place")}
        onKeyDown={event=>{if(event.key==="ArrowDown"){event.preventDefault(); setPanel("place");requestAnimationFrame(()=>form.current?.querySelector<HTMLButtonElement>(".vh-option")?.focus());}}}
        aria-label="Where" aria-expanded={panel==="place"} aria-controls={panel==="place"?"vh-destinations":undefined}
        role="combobox" aria-autocomplete="list" aria-haspopup="dialog"/>
    </label>
    {panel==="place"&&<div id="vh-destinations" className="vh-pop vh-places" role="dialog" aria-label="Destinations">
      <div className="vh-pophead"><strong>{typed?"Search results":"Suggested destinations"}</strong>{dismiss}</div>
      {!typed&&<button type="button" className="vh-option" onClick={()=>selectPlace("")}><span className="vh-globe"><Globe2 size={22}/></span><span><strong>Anywhere</strong><small>Explore all journeys</small></span></button>}
      {options.map(p=><button type="button" className="vh-option" key={p.name} onClick={()=>selectPlace(p.name)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img width={48} height={48} alt="" src={p.image}/>
        <span><strong>{p.name}</strong><small>{p.packagesCount} {p.packagesCount===1?"journey":"journeys"}</small></span>
        {p.startingPrice!==null&&<span className="vh-from">From ₹{p.startingPrice.toLocaleString("en-IN")}</span>}
      </button>)}
      {typed&&<>
        <button className="vh-option" type="submit"><Search size={18}/><span>Search trips for “{place.trim()}”</span></button>
        {!options.length&&<Link href="/planner" className="vh-option">Plan a custom itinerary</Link>}
      </>}
    </div>}
    <button type="button" className="vh-field vh-when" data-active={panel==="date"} aria-expanded={panel==="date"} aria-haspopup="dialog"
      ref={when} onClick={()=>setPanel(panel==="date"?null:"date")}><strong>When</strong><span>{dates}</span></button>
    {range?.from&&<input type="hidden" name="departure" value={iso(range.from)}/>}
    {range?.to&&<input type="hidden" name="return" value={iso(range.to)}/>}
    {flex>0&&range?.from&&<input type="hidden" name="flex" value={flex}/>}
    {panel==="date"&&<div className="vh-pop vh-dates" role="dialog" aria-label="Travel dates">
      <div className="vh-pophead"><strong>{range?.from&&!range.to?"Choose a return date":"Choose your dates"}</strong>{dismiss}</div>
      <Suspense fallback={<p role="status">Loading calendar…</p>}><Calendar range={range} setRange={setRange}/></Suspense>
      <div className="vh-flex" role="group" aria-label="Date flexibility">
        {[0,1,3,7].map(n=><button key={n} type="button" aria-pressed={flex===n} onClick={()=>setFlex(n)}>{n?"± "+n+" day"+(n>1?"s":""):"Exact dates"}</button>)}
      </div>
      <div className="vh-popfoot"><button type="button" onClick={()=>{setRange(undefined);setFlex(0);}}>Clear dates</button><button className="vh-go" type="button" onClick={()=>close("party")}>Next</button></div>
    </div>}
    <button type="button" className="vh-field vh-who" data-active={panel==="party"} aria-expanded={panel==="party"} aria-haspopup="dialog"
      ref={who} onClick={()=>setPanel(panel==="party"?null:"party")}><strong>Who</strong>
      <span>{children?adults+children+" guests":adults+" adult"+(adults===1?"":"s")}</span></button>
    <input type="hidden" name="adults" value={adults}/>
    {children>0&&<input type="hidden" name="children" value={children}/>}
    {panel==="party"&&<div className="vh-pop vh-guests" role="dialog" aria-label="Travellers">
      <div className="vh-pophead"><strong>Who’s travelling?</strong>{dismiss}</div>
      <Guests label="Adults" description="Aged 13 or over" count={adults} min={1} max={12} onChange={setAdults}/>
      <Guests label="Children" description="Aged 2 to 12" count={children} min={0} max={8} onChange={setChildren}/>
      <div className="vh-popfoot"><button type="button" onClick={()=>{setAdults(2);setChildren(0);}}>Reset</button><button className="vh-go" type="submit">Show journeys</button></div>
    </div>}
    <button ref={submit} type="submit" className="vh-go vh-submit"><Search strokeWidth={2.2} size={18}/> Search</button>
    {panel==="preview"&&<div className="vh-pop vh-preview" role="dialog" aria-label="Journey suggestions">
      <div className="vh-pophead"><strong>Journeys to explore</strong>{dismiss}</div>
      {trips.map(trip=><Link key={trip.slug} href={"/holidays/packages/"+encodeURIComponent(trip.slug)+"?adults=2"} className="vh-option">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img width={60} height={60} alt="" src={trip.image}/>
        <span><strong>{trip.title}</strong><small>{trip.destination} · {trip.days} days · 2 adults</small></span>
        {trip.price!==null&&<span className="vh-from">From ₹{trip.price.toLocaleString("en-IN")} / person</span>}
      </Link>)}
      <div className="vh-popfoot"><Link href="/holidays?adults=2" className="vh-go">View all journeys</Link></div>
    </div>}
  </form>;
}
