"use client";
import { useState,useRef,useEffect } from "react";
import Link from "@/components/PageLink";
import {Pause,Play} from "lucide-react";

type Story = {title:string;slug:string;photo:string;place:string|null;packageName:string};
export default function Experiences({cards}:{cards:Story[]}) {
  const [index,setIndex]=useState(0);
  const [stopped,setStopped]=useState(false);
  const [focus,setFocus]=useState(false);
  const [visible,setVisible]=useState(false);
  const [reduced,setReduced]=useState(true);
  const node=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const query=matchMedia("(prefers-reduced-motion: reduce)");
    function sync(){setReduced(query.matches)}
    sync();
    query.addEventListener("change",sync);
    const watch=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting),{threshold:.3});
    if(node.current)watch.observe(node.current);
    return ()=>{watch.disconnect();query.removeEventListener("change",sync)};
  },[]);
  const playing=visible&&!stopped&&!reduced&&!focus&&cards.length>1;
  useEffect(()=>{
    if (!playing) return;
    const timer=setInterval(()=>{if (!document.hidden)setIndex(i=>(i+1)%cards.length)},6500);
    return ()=>clearInterval(timer);
  },[playing,cards.length]);
  const current=cards[index];
  return <div ref={node} className="j-feature" data-playing={playing}
    onFocus={e=>setFocus(e.currentTarget.matches(":focus-within")&&e.target.matches(":focus-visible"))} onBlur={()=>setFocus(false)}>
    <img className="j-backdrop" alt="" loading="lazy" src={current.photo}/>
    <div key={current.slug} aria-live={playing?"off":"polite"}>
      <h3>{current.title}</h3>
      <p>{current.packageName}</p>
    </div>
    <Link className="j-cta" href={"/holidays/packages/"+current.slug}>View trip</Link>
    <div className="j-tabs">{cards.map((card,i)=><button key={card.slug} type="button" aria-pressed={index===i} onClick={()=>{setIndex(i);setStopped(true)}}>{card.place}</button>)}
      {!reduced&&cards.length>1&&<button type="button" aria-label={stopped?"Play slideshow":"Pause slideshow"} onClick={()=>setStopped(!stopped)}>{stopped?<Play size={17}/>:<Pause size={17}/>}</button>}
    </div>
  </div>
}
