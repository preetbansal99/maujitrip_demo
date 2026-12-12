"use client";
import {useState, type ReactNode} from "react";
import Link from "./PageLink";
import {journeyPhoto,withPreferences} from "./journeyData";
import JourneyHeart,{useShortlist} from "./JourneyHeart";
import {ArrowUpRight,Heart} from "lucide-react";
import {SlidersHorizontal,ChevronUp,Plane,Hotel,Utensils,Car,MapPin,TrainFront} from "lucide-react";

type Row={price:number|null;nights:number|null;location:string;inclusions:string[];days?:number|null;summary?:string|null;places?:string[];title:string;slug:string;priceBasis:string|null;domestic?:boolean};
const compare=(a:number|null,b:number|null,sign:number)=>a==null?(b==null?0:1):b==null?-1:sign*(a-b);
const services=[
  {label:"Flight",test:/\bflights?\b|round trip economy/i,Icon:Plane},
  {label:"Train",test:/\btrain tickets?\b|\brail travel\b/i,Icon:TrainFront},
  {label:"Stay",test:/hotel|room|occupancy|accommodation|houseboat|nights? near|resort/i,Icon:Hotel},
  {label:"Meal",test:/meal|breakfast|dinner|lunch|full board|buffet/i,Icon:Utensils},
  {label:"Transfer",test:/transfer|pickup|sedan|cab\b|private ac|private twelve-seat/i,Icon:Car},
  {label:"Sightseeing",test:/sight|visit|safari|cruise|tour|ride|city trip|burj|fort/i,Icon:MapPin}
];
function Group({title,children}:{title:string;children:ReactNode}){
  return <details open><summary>{title}<ChevronUp size={13}/></summary>{children}</details>;
}
function Checks({title,options,values,update,searchable=false}:{title:string;options:{key:string;label:string;count?:number}[];values:string[];update:(v:string[])=>void;searchable?:boolean}){
  const [q,setQ]=useState("");
  const shown=options.filter(({label})=>label.toLowerCase().includes(q.trim().toLowerCase()));
  return <Group title={title}>
    {searchable&&<input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder={"Search "+title.toLowerCase()+"..."} aria-label={"Search "+title.toLowerCase()}/>}
    <div className="hl-options">{shown.length?shown.map(({key,label,count})=><label key={key}><input type="checkbox" checked={values.includes(key)} onChange={e=>update(e.target.checked?[...values,key]:values.filter(x=>x!==key))}/>{label}<small>{count}</small></label>):<span>No matches</span>}</div>
  </Group>;
}
const money=(n:number)=>"₹"+n.toLocaleString("en-IN");
type Props={ rows:Row[]; preferences?:Record<string,string>; saved?:boolean };
export default function PackageGrid({rows,preferences={},saved=false}:Props){
  const favourites=useShortlist();
  const [onlySaved,setOnlySaved]=useState(saved);
  const regional=rows.some(i=>i.domestic===true)&&rows.some(i=>i.domestic===false);
  const [region,setRegion]=useState<boolean|null>(null);
  const subset=rows.filter(x=>region===null||x.domestic===region);
  const prices=rows.flatMap(x=>x.price==null?[]:[x.price]);
  const max=prices.length?Math.max(...prices):0,min=prices.length?Math.min(...prices):0;
  const items=rows.map((x,i)=>({...x,i,tags:services.filter(s=>x.inclusions.some(v=>s.test.test(v)))}));
  const nights=Array.from(new Set(subset.map(x=>x.nights).filter(x=>x!=null))).sort((a,b)=>a-b);
  const locations=Array.from(new Set(subset.map(x=>x.location).filter(Boolean))).sort();
  const included=services.filter(s=>items.some(x=>(region===null||x.domestic===region)&&x.tags.includes(s)));
  const [price,setPrice]=useState(max);
  const [low,setLow]=useState(min);
  const [length,setLength]=useState<string[]>([]);
  const [where,setWhere]=useState<string[]>([]);
  const [include,setInclude]=useState<string[]>([]);
  const [version,setVersion]=useState(0);
  const [sort,setSort]=useState("Recommended");
  const visible=items.filter(x=>(!onlySaved||favourites.includes(x.slug))&&(region===null||x.domestic===region)&&(!length.length||length.includes(String(x.nights)))&&(!where.length||where.includes(x.location))&&include.every(s=>x.tags.some(t=>s===t.label))&&
    ((price===max&&low===min)||(x.price!=null&&x.price<=price&&x.price>=low)));
  if(sort==="Shortest first")visible.sort((a,b)=>compare(a.nights,b.nights,1));
  else if(sort!=="Recommended")visible.sort((a,b)=>compare(a.price,b.price,sort==="Price: low to high"?1:-1));
  const [filtersOpen,setFiltersOpen]=useState(false);
  function reset(){setOnlySaved(false);setRegion(null);setLength([]);setWhere([]);setPrice(max);setLow(min);setSort("Recommended");setInclude([]);setVersion(v=>v+1)}
  return <>
    <div className="hl-region">{regional&&[null,true,false].map(v=><button key={String(v)} type="button" aria-pressed={!onlySaved&&region===v} onClick={()=>{reset();setRegion(v)}}>{v===null?"All trips":v?"Domestic":"International"}</button>)}
      <button type="button" aria-pressed={onlySaved} onClick={()=>{setRegion(null);setOnlySaved(!onlySaved)}}>
        <Heart size={15} fill={onlySaved?"currentColor":"none"} aria-hidden="true"/> Favourites ({favourites.length})
      </button>
    </div>
    <div className="hl-list">
    <aside className="hl-refine">
      <button className="hl-toggle" type="button" aria-expanded={filtersOpen} aria-controls="hl-refinements" onClick={()=>setFiltersOpen(!filtersOpen)}>
        <SlidersHorizontal size={16}/>{filtersOpen?"Hide filters":"Filter trips"}<ChevronUp size={16}/>
      </button>
      <section id="hl-refinements" key={version} data-open={filtersOpen}>
      <div><SlidersHorizontal size={14}/><b>Filters</b><button onClick={reset}>Reset all</button></div>
      {max>min&&<Group title="Price per person">
        <div className="hl-range" style={{background:"linear-gradient(to right,#ddd9cf "+(low-min)/(max-min)*100+"%,#17322c 0 "+(price-min)/(max-min)*100+"%,#ddd9cf 0)"}}>
          <input aria-label="Minimum price" style={{zIndex:low===max?1:0}} type="range" min={min} max={max} value={low} onChange={e=>setLow(Math.min(price,Number(e.target.value)))}/>
          <input aria-label="Maximum price" type="range" min={min} max={max} value={price} onChange={e=>setPrice(Math.max(low,Number(e.target.value)))}/>
        </div>
        <div className="hl-bounds"><span>Min<b>{money(low)}</b></span>–<span>Max<b>{money(price)}</b></span></div>
      </Group>}
      {nights.length>0&&<Checks title="Duration" options={nights.map(n=>{const group=subset.filter(x=>x.nights===n);return {key:String(n),label:(group[0].days?group[0].days+" days / ":"")+n+" night"+(n===1?"":"s"),count:group.length}})} values={length} update={setLength}/>}
      {locations.length>1&&<Checks title="Destinations" options={locations.map(x=>({key:x,label:x}))} values={where} update={setWhere} searchable/>}
      {included.length>0&&<Checks title="Includes" options={included.map(s=>({key:s.label,label:s.label}))} values={include} update={setInclude} searchable/>}
      <button type="button" className="hl-apply" onClick={()=>setFiltersOpen(false)}>Show {visible.length} {visible.length===1?"trip":"trips"}</button>
      </section>
    </aside>
    <div>
      <div className="hl-sort">
        <output aria-live="polite"><b>{visible.length}</b> {visible.length===1?"package":"packages"} found</output>
        <select aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value)}>
          {["Recommended","Price: low to high","Price: high to low","Shortest first"].map(x=><option key={x}>{x}</option>)}
        </select>
      </div>
      {visible.length?<div className="hl-cards">{visible.map(x=><article key={x.slug}>
        <Link href={withPreferences("/holidays/packages/"+x.slug,preferences)} aria-label={"View package: "+x.title}>
          <div className="hl-scene">
            <img src={journeyPhoto(x.slug)} alt="" width="440" height="288" loading="lazy" decoding="async"/>
            {x.location&&<span className="j-place"><MapPin size={13} aria-hidden="true"/>{x.location}</span>}
          </div>
          <div className="hl-copy">
            <div className="hl-byline">
              {x.days!=null&&x.nights!=null&&<span>{x.days} {x.days===1?"day":"days"} / {x.nights} {x.nights===1?"night":"nights"}</span>}
            </div>
            <h3>{x.title}</h3>
            {!!x.places?.length&&<p>{x.places.slice(0,3).join(" · ")}{x.places.length>3?" +"+(x.places.length-3):""}</p>}
            {!x.places?.length&&x.summary&&<p>{x.summary}</p>}
            {!!x.tags.length&&<ul className="hl-amenities" aria-label="Included">
              {x.tags.slice(0,3).map(({label,Icon})=><li key={label}><Icon aria-hidden="true" size={15}/>{label}</li>)}
            </ul>}
          </div>
          <div className="hl-rate">
            {x.price!=null?<div><p>{/per person/i.test(x.priceBasis||"")?"From, per person":x.priceBasis||"Published price"}</p>
              <strong>{money(x.price)}</strong></div>:<p>Price on request</p>}
            <span>View trip <ArrowUpRight size={16}/></span>
          </div>
        </Link>
        <JourneyHeart slug={x.slug} title={x.title}/>
      </article>)}</div>:<p role="status">{onlySaved&&!favourites.length?"Tap the heart on a trip to save it on this device.":"No packages match these filters."} <button onClick={reset} className="font-bold underline">Show all</button></p>}
    </div>
  </div></>;
}
