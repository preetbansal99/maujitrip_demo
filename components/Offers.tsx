"use client";
import {useRef,useState} from "react";
import Link from "@/components/PageLink";
import { ArrowLeft,ArrowRight, ArrowUpRight } from "lucide-react";
import type {HomeCatalog} from "@/lib/server/catalog";
import {tripPhoto} from "./tripPhotos";
export default function Offers({offers}:Pick<HomeCatalog,"offers">) {
  const [selected,setSelected]=useState("");
  const strip=useRef<HTMLDivElement>(null);
  if (!offers.length)return null;
  const category=(s:string|null)=>s?s.trim().charAt(0).toUpperCase()+s.trim().slice(1).toLowerCase():"";
  const tabs=[...new Set(["Flight","Hotel","Bus","Holiday",...offers.flatMap(o=>o.category?[category(o.category)]:[])])];
  const service=(type:string|null)=>type==="Flight"?"/flights":type==="Hotel"?"/hotels":type==="Bus"?"/bus":"/holidays";
  const visible=offers.filter(x=>!selected||category(x.category)===selected);
  const slide=(dir:number)=>{
    const track=strip.current;
    if(!track)return;
    const end=track.scrollWidth-track.clientWidth;
    const next=track.scrollLeft+dir*((track.children[0]?.clientWidth||280)+20);
    track.scrollTo({left:dir>0&&track.scrollLeft>=end-1?0:dir<0&&track.scrollLeft<1?end:next,behavior:"smooth"});
  };
  return <section id="offers" aria-labelledby="offers-heading" className="mt-width mt-offers">
    <h2 id="offers-heading" className="mt-title">Our Exclusive Offers</h2>
    <div className="mt-category-tabs">
      {["",...tabs].map(tab=><button type="button" key={tab} aria-pressed={tab===selected} onClick={()=>{setSelected(tab);strip.current?.scrollTo(0,0)}}>{tab||"All Offers"}</button>)}
    </div>
    <div className="relative">
      <div className="mt-strip no-scrollbar" ref={strip}>
        {!visible.length&&<p role="status" className="empty-offers">No current {selected.toLowerCase()} offers in this catalogue. <Link href={service(selected)}>Explore {selected.toLowerCase()} options</Link></p>}
        {visible.map((o,i)=><article key={o.id}>
          <img alt="" loading="lazy" src={tripPhoto(["beach","family","hotel","mountain","bus"][i%5])}/>
          <div>
            <small>{o.category} offer</small>
            <h3>{o.title}</h3>
            {o.summary&&<p>{o.summary}</p>}
            {o.expiresOn&&<p>Listed until {o.expiresOn}</p>}
          </div>
          <Link className="offer-view" aria-label={"See travel options for "+o.title} href={service(category(o.category))}><ArrowUpRight size={20}/></Link>
        </article>)}
      </div>
      {visible.length>1&&<><button className="mt-pan mt-prev" aria-label="Previous offer" onClick={()=>slide(-1)}><ArrowLeft size={18}/></button>
        <button className="mt-pan mt-next" aria-label="Next offer" onClick={()=>slide(1)}><ArrowRight size={18}/></button></>}
    </div>
    <p className="sr-only">Confirm dates and eligibility with the provider. This demo doesn’t apply discounts.</p>
  </section>;
}
