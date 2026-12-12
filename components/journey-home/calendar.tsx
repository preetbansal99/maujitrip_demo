"use client";

import { useEffect, useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";

export default function Calendar({range,setRange}:{range:DateRange|undefined;setRange:(v:DateRange|undefined)=>void}) {
  const [months,setMonths]=useState(()=>window.matchMedia("(min-width: 840px)").matches?2:1);
  useEffect(()=>{
    const query=window.matchMedia("(min-width: 840px)");
    function update(){setMonths(query.matches?2:1);}
    query.addEventListener("change",update);
    return ()=>query.removeEventListener("change",update);
  },[]);
  const today=new Date();
  today.setHours(0,0,0,0);
  return <DayPicker mode="range" min={1} weekStartsOn={1} numberOfMonths={months}
    defaultMonth={range?.from??today} startMonth={today} disabled={{before:today}}
    selected={range} onSelect={setRange} resetOnSelect/>;
}
