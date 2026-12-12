"use client";
import {useRef,useState} from "react";
import Link from "@/components/PageLink";
import {Calendar,ChevronDown,ChevronLeft,ChevronRight,Hotel,MapPin,Tag,Utensils,X} from "lucide-react";
import {useSuggestedDate} from "@/lib/browser-defaults";
import type {Listing} from "@/lib/server/catalog";

const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
export function TripPictures({pictures}:{pictures:string[]}){
  const [selected,setSelected]=useState<number|null>(null);
  const change=(d:number)=>setSelected(i=>((i??0)+d+pictures.length)%pictures.length);
  return <figure>
    <div className="pkg-gallery" data-size={pictures.length}>
      {pictures.slice(0,5).map((src,i)=><button key={src} type="button" aria-label={"Show illustration "+(i+1)} onClick={()=>setSelected(i)}>
        <img alt="" src={src} decoding="async" fetchPriority={i===0?"high":"auto"}/>
        {i===4&&pictures.length>5&&<span>+{pictures.length-5} more</span>}
      </button>)}
    </div>
    <figcaption>Illustrative scenes only, not photos of the included stay or exact itinerary.</figcaption>
    {selected!==null&&<dialog className="mt-slides" aria-label="Illustrative travel scenes"
      ref={el=>{if(el&&!el.open)el.showModal()}} onClose={()=>setSelected(null)} onKeyDown={e=>{if(e.key==="ArrowRight")change(1);if(e.key==="ArrowLeft")change(-1)}}>
      <button type="button" aria-label="Close gallery" className="absolute top-3 right-3" onClick={e=>e.currentTarget.closest("dialog")?.close()}><X size={19}/></button>
      <button type="button" aria-label="Previous illustration" onClick={()=>change(-1)}><ChevronLeft/></button>
      <div><img key={selected} src={pictures[selected]} alt={"Travel illustration "+(selected+1)}/><p aria-live="polite" className="text-center mt-2 text-white">{selected+1} / {pictures.length}</p></div>
      <button type="button" aria-label="Next illustration" onClick={()=>change(1)}><ChevronRight/></button>
    </dialog>}
  </figure>;
}

function endDate(date:string,nights:number|null){
  if(!date||nights==null)return "—";
  const d=new Date(date+"T12:00:00Z");
  if(!Number.isFinite(d.getTime()))return "—";
  d.setUTCDate(d.getUTCDate()+nights);
  return d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"});
}

export function TripSummary({item,preferences={}}:{item:Listing;preferences?:Record<string,string>}) {
  const today=useSuggestedDate(0);
  const min=Math.max(1,item.minTravellers||1),max=Math.max(min,item.maxTravellers??9);
  const requested=Number(preferences.adults||0);
  const [guests,setGuests]=useState(Math.min(max,Math.max(min,requested||2)));
  const [date,setDate]=useState(preferences.departure||"");
  const past=Boolean(today&&date&&date<today);
  const review=useRef<HTMLDialogElement>(null);
  const unit=item.pricePerPerson, list=item.originalPricePerPerson;
  const saving=unit!=null&&list!=null&&list>unit?list-unit:0;
  const base=unit==null?"On request":money(unit*guests);
  const quoted=guests===2&&!date&&item.twoAdultTotalInr!=null;
  const conflict=item.taxStatus==="conflicting";
  const end=past?"—":endDate(date,item.nights);
  const showReview=()=>{if(!past)review.current?.showModal()};
  return <aside className="pkg-card" aria-label="Package Summary">
    <div className="pkg-price">
      <h2>Package price</h2>
      <div className="pkg-unit"><small>From</small><strong>{item.priceInr==null?"On request":money(item.priceInr)}</strong>
        {list!=null&&<s>{money(list)}</s>}<span>{unit==null?item.priceBasis:"per person"}</span>
        <b>{conflict?"Check GST":"Before taxes"}</b>
      </div>
      <output>≈ {base} for {guests} {guests===1?"guest":"guests"}</output>
    </div>
    <div className="pkg-controls">
      {saving>0&&list!=null&&<p className="pkg-saving"><Tag size={13}/>{Math.round(100*saving/list)}% off · {money(saving)} less per person</p>}
      {item.days!=null&&item.nights!=null&&<p className="pkg-duration">{item.days} days · {item.nights} {item.nights===1?"night":"nights"}{item.destination&&" in "+item.destination}</p>}
      <div><b>Travel dates</b>
        <div className="pkg-dates">
          <label>Start date<input type="date" min={today} value={date} aria-invalid={past} aria-describedby={past?"trip-date-note":undefined} onChange={e=>setDate(e.target.value)}/></label>
          <div>End date ({item.nights}N)<output>{end}</output></div>
        </div>
      </div>
      {past&&<p id="trip-date-note" role="alert">Choose today or a later date.</p>}
      <label className="pkg-guests">Guests
        <select aria-label="Travellers" value={guests} onChange={e=>setGuests(Number(e.target.value))}>
          {Array.from({length:max-min+1},(_,i)=><option key={i} value={min+i}>{min+i} {min+i===1?"guest":"guests"}</option>)}
        </select>
      </label>
      {!!requested&&(requested<min||requested>max)&&<p className="j-est-note">You searched for {requested} {requested===1?"adult":"adults"}. This estimate supports {min}–{max} guests.</p>}
      {!!Number(preferences.children)&&<p className="j-est-note">Children in your search: {preferences.children}. Only adults are priced here. Check child rates separately.</p>}
      {preferences.return&&<p className="j-est-note">Requested return: {preferences.return}{preferences.flex?" (±"+preferences.flex+" days)":""}. The package length determines the end date.</p>}
      <button type="button" className="pkg-action" aria-haspopup="dialog" onClick={showReview} disabled={past}>Review estimate</button>
      <p className="pkg-small">Demo only · No bookings or live quotes</p>
    </div>
    <div className="pkg-dock"><div>
      <div><span>{guests} {guests===1?"adult":"adults"}</span><strong>{quoted?money(item.twoAdultTotalInr!):base}</strong> {quoted?"incl. GST · undated":conflict?"base · verify GST":"before taxes"}</div>
      <button className="pkg-action" type="button" aria-haspopup="dialog" onClick={showReview} disabled={past}>Review estimate</button>
    </div></div>
    <dialog className="pkg-review" ref={review} aria-labelledby="pkg-review-title">
      <button type="button" aria-label="Close estimate" onClick={()=>review.current?.close()}><X/></button>
      <h2 id="pkg-review-title">Your estimate</h2>
      <p>{item.title} · {guests} {guests===1?"guest":"guests"}</p>
      <p><Calendar size={15}/> {date?date+" → "+end:"No dates selected"}</p>
      <p><b>Base estimate: {base}</b></p>
      {item.twoAdultTotalInr!=null&&<p>Undated reference for two adults: <b>{money(item.twoAdultTotalInr)}</b> including GST, as listed.</p>}
      <p>{item.taxNote}</p>{item.note&&<p className="pkg-note">{item.note}</p>}
      {item.maxTravellers==null&&<p>Preview limit: {max} guests. No maximum was listed.</p>}
      <p>No availability check or booking. The planner uses separate samples and won’t carry over dates or guest counts.</p>
      <Link className="pkg-action" href={item.destination?"/planner?destination="+encodeURIComponent(item.destination):"/planner"}>Plan a sample itinerary</Link>
    </dialog>
  </aside>;
}

export function TripItinerary({item}:{item:Listing}){
  const [tab,setTab]=useState("Overview");
  const [days,setDays]=useState<number[]>(()=>item.itinerary.slice(0,1).map(d=>d.day));
  const expanded=days.length===item.itinerary.length;
  return <div className="pkg-body">
    <nav aria-label="Package details">
      {["Overview","Pricing & taxes","Inclusions & Exclusions"].map(name=><button type="button" key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</button>)}
      <Link href="/cancellation-refund">Cancellation & refund policy</Link>
      <Link href="/terms">Terms & Conditions</Link>
    </nav>
    <section className="pkg-panel">
      {tab==="Overview"?<>
        <div className="pkg-caption"><h2>Itinerary</h2>{!!item.itinerary.length&&<button onClick={()=>setDays(expanded?[]:item.itinerary.map(d=>d.day))} type="button">{expanded?"Collapse all":"Expand all"}</button>}</div>
        {!item.itinerary.length&&<p>No daily schedule was published in this listing.</p>}
        {item.itinerary.map(day=>{
          const open=days.includes(day.day);
          const meals=day.mealCodes?.split(",").map(code=>({B:"Breakfast",D:"Dinner",L:"Lunch",none:"No meals"}[code.trim()])).filter(Boolean).join(" · ");
          return <article key={day.day}>
            <button type="button" aria-expanded={open} onClick={()=>setDays(current=>open?current.filter(n=>n!==day.day):[...current,day.day])}>
              <b>Day {day.day}</b><strong>{day.title||"Day plan"}</strong>{day.place&&<span><MapPin size={11}/>{day.place}</span>}<ChevronDown size={15}/>
            </button>
            {open&&<div><p>{day.description}</p><div className="pkg-facts">{day.hotel&&<span><Hotel/>{day.hotel}</span>}{meals&&<span><Utensils/>{meals}</span>}</div></div>}
          </article>;
        })}
      </>:tab==="Pricing & taxes"?<>
        <h2>{tab}</h2><p>{item.priceBasis}: {item.priceInr!=null?money(item.priceInr):"On request"}</p>
        {item.twoAdultTotalInr!=null&&<p>Two adults, undated: {money(item.twoAdultTotalInr)} including GST as listed.</p>}
        <p>{item.taxNote}</p>
      </>:(["inclusions","exclusions"] as const).map(field=><section key={field}><h2>{field==="inclusions"?"Included":"Not included"}</h2>
        {item[field].length?<ul>{item[field].map((value,index)=><li key={index}>{value}</li>)}</ul>:<p>Not specified in the snapshot.</p>}</section>)}
    </section>
  </div>;
}
