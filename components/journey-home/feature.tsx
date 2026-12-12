"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import Link from "@/components/PageLink";

const slides = [
  {place:"Manali", image:"manali", title:"Into the\nHimalayas", text:"From the cafés of Manali to the open slopes of Solang Valley."},
  {place:"Kerala", image:"kerala", title:"Take the\nwaterway", text:"Go from the tea gardens of Munnar to a quiet night on the backwaters."},
  {place:"Rajasthan", image:"jaisalmer", title:"A night in\nthe dunes", text:"Step out of Jaisalmer’s sandstone streets and into the Thar Desert."},
  {place:"Goa", image:"goa", title:"On the\nKonkan coast", text:"Follow a morning in Old Goa with a long afternoon by the sea."},
];

export default function Feature() {
  const [index,setIndex]=useState(0);
  const [playing,setPlaying]=useState(true);
  const [visible,setVisible]=useState(false);
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>{
    const section=ref.current;
    if(!section)return;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setPlaying(!motion.matches);
    update();
    motion.addEventListener("change",update);
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.1});
    observer.observe(section);
    return ()=>{observer.disconnect();motion.removeEventListener("change",update);};
  },[]);
  useEffect(()=>{
    if(!playing||!visible)return;
    const timer=window.setTimeout(()=>setIndex(i=>(i+1)%slides.length),8000);
    return ()=>window.clearTimeout(timer);
  },[index,playing,visible]);
  const slide=slides[index];
  return <section className="vh-feature" ref={ref} aria-label="Destination spotlight" aria-roledescription="carousel"
    onFocusCapture={event=>{if(event.target.matches(":focus-visible"))setPlaying(false);}}>
    {slides.map(({place,image},i)=>
      // eslint-disable-next-line @next/next/no-img-element
      <img key={place} alt="" width={1200} height={720} className="vh-slide"
        loading="lazy" src={"/images/journeys/"+image+".webp"} data-active={i===index}/>
    )}
    <div className="vh-inner">
      <div key={slide.place} className="vh-story" aria-live={playing?"off":"polite"}>
        <p className="vh-badge">Discover {slide.place}</p>
        <h2>{slide.title}</h2>
        <p>{slide.text}</p>
        <Link className="vh-pill" href={"/holidays?destination="+slide.place}>Explore {slide.place}</Link>
      </div>
      <div className="vh-switch" data-running={playing&&visible}>
        {slides.map(({place},i)=><button key={place} type="button" aria-pressed={index===i}
          onClick={()=>{setPlaying(false);setIndex(i);}}>{place}</button>)}
        <button type="button" aria-label={playing?"Pause slideshow":"Play slideshow"} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
      </div>
    </div>
  </section>;
}
