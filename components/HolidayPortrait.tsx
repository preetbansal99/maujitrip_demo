"use client";
import {useEffect,useRef,useState} from "react";
import Link from "@/components/PageLink";
import {Pause,Play} from "lucide-react";
import {journeyPhoto} from "./journeyData";
import "./holiday-list.css";

type Choice={id:string;title:string;href:string};
export default function HolidayPortrait({choices}:{choices:Choice[]}) {
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [hover,setHover]=useState(false);
  const [focus,setFocus]=useState(false);
  const [inView,setInView]=useState(false);
  const [reduce,setReduce]=useState(true);
  const viewport=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setReduce(media.matches);
    sync();
    media.addEventListener("change",sync);
    const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting));
    if(viewport.current)observer.observe(viewport.current);
    return ()=>{observer.disconnect(); media.removeEventListener("change",sync)};
  },[]);
  useEffect(()=>{
    if(paused||hover||focus||reduce||!inView||choices.length<2)return;
    const timer=setInterval(()=>{
      if(!document.hidden)setIndex(i=>(i+1)%choices.length);
    },5500);
    return ()=>clearInterval(timer);
  },[paused,hover,focus,reduce,inView,choices.length]);
  if(!choices.length)return null;
  const current=choices[index]||choices[0];
  return <div ref={viewport} className="hl-portrait"
    onPointerEnter={e=>{if(e.pointerType==="mouse")setHover(true)}} onPointerLeave={()=>setHover(false)}
    onFocus={e=>{if(e.target.matches(":focus-visible"))setFocus(true)}} onBlur={()=>setFocus(false)}>
    <Link href={current.href}>
      <img key={current.id} src={journeyPhoto(current.id)} alt="" loading="lazy" decoding="async"/>
      <span>{current.title}<small>Tour packages</small></span>
    </Link>
    <div>{choices.map((c,i)=><button type="button" key={c.id} aria-label={"Show "+c.title+" photo"} aria-pressed={i===index} onClick={()=>setIndex(i)}/>)}</div>
    {choices.length>1&&<button className="hl-play" type="button" aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>setPaused(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
  </div>;
}
