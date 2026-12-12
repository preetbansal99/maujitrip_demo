"use client";
import {useRef,useState,useEffect,useId} from "react";
import {ChevronDown,Minus,Plus,UsersRound} from "lucide-react";
import "./ticket.css";

export type Values=Record<string,string>;
export function dateAfter(day:string) {
  if(!day)return "";
  const d=new Date(day+"T12:00:00Z");
  if(isNaN(d.getTime()))return "";
  d.setUTCDate(d.getUTCDate()+1);
  return d.toISOString().slice(0,10);
}
export function DateField({name,label,value,min,onChange}:{name:string;label:string;value:string;min:string;onChange:(value:string)=>void}){
  const date=new Date(value+"T12:00:00Z");
  const valid=value&&!isNaN(date.getTime());
  return <label className="ticket-field ticket-date">
    <span>{label}</span>
    <strong>{valid?date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):"Select date"}</strong>
    <small>{valid?date.toLocaleDateString("en-GB",{weekday:"long",timeZone:"UTC"}):"Choose a date"}</small>
    <input type="date" min={min} value={value} name={name} aria-label={label} required
      onClick={event=>{try{event.currentTarget.showPicker()}catch{/* the native calendar is still accessible */}}}
      onChange={event=>onChange(event.target.value)}/>
  </label>;
}
const cabins=["Economy","Premium Economy","Business","First Class"];
function count(value:string,min:number,max:number) {
  return Number.isInteger(Number(value))?Math.min(max,Math.max(min,Number(value))):min;
}
export function Party({hotel=false,initial}:{hotel?:boolean;initial:Values}){
  const adults=count(initial.adults,1,9), children=count(initial.children,0,9-adults);
  const [group,setGroup]=useState({adults,children,infants:hotel?0:count(initial.infants,0,Math.min(9-adults-children,adults)),rooms:hotel?count(initial.rooms,1,adults):1});
  const [cabin,setCabin]=useState(cabins.includes(initial.cabin)?initial.cabin: cabins[0]);
  const [open,setOpen]=useState(false);
  const ref=useRef<HTMLDivElement>(null),btn=useRef<HTMLButtonElement>(null);
  const menuId=useId();
  const total=group.adults+group.children+group.infants;
  useEffect(()=>{
    if(!open)return;
    const hide=(event:Event)=>{if(!ref.current?.contains(event.target as Node))setOpen(false)};
    document.addEventListener("pointerdown",hide);
    // Reaching a limit disables the focused counter and can cause a null blur.
    // Close only when focus actually moves to a control outside the picker.
    document.addEventListener("focusin",hide);
    return ()=>{
      document.removeEventListener("pointerdown",hide);
      document.removeEventListener("focusin",hide);
    };
  },[open]);
  const fields:{name:keyof typeof group;label:string;min:number;max:number}[]=[
    {name:"adults",label:hotel?"Adults":"Adults (12+)",min:Math.max(group.rooms,group.infants),max:group.adults+9-total},
    {name:"children",label:hotel?"Children":"Children (2–11)",min:0,max:group.children+9-total},
    hotel?{name:"rooms",label:"Rooms",min:1,max:group.adults}:{name:"infants",label:"Infants (under 2)",min:0,max:Math.min(group.adults,group.infants+9-total)}
  ];
  return <div className="ticket-party" ref={ref} onKeyDown={e=>{if(e.key==="Escape"){setOpen(false);btn.current?.focus()}}}>
    {fields.map(({name})=><input key={name} type="hidden" name={name} value={group[name]}/>)}
    {!hotel&&<input type="hidden" name="cabin" value={cabin}/>}
    <button type="button" className="ticket-field" ref={btn} aria-controls={open?menuId:undefined} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span>{hotel?"Rooms & guests":"Travellers & Class"} <ChevronDown size={14} aria-hidden="true"/></span>
      <strong>{total} {hotel?("guest"+(total!==1?"s":"")):("Traveller"+(total!==1?"s":""))}</strong>
      <small>{hotel?group.rooms+" room"+(group.rooms!==1?"s":""):cabin}</small>
    </button>
    {open&&<div id={menuId} className="mt-party-pop ticket-pop" role="group" aria-label={hotel?"Room selector":"Traveller selector"}>
      <b className="inline-flex items-center gap-2"><UsersRound size={17}/>Up to 9 travellers</b>
      {fields.map(({name,label,min,max})=><div key={name} className="ticket-counter">
        <span>{label}</span>
        <button type="button" aria-label={"Remove "+name} disabled={group[name]<=min} onClick={()=>setGroup({...group,[name]:group[name]-1})}><Minus size={14}/></button>
        <output>{group[name]}</output>
        <button type="button" aria-label={"Add "+name} disabled={group[name]>=max} onClick={()=>setGroup({...group,[name]:group[name]+1})}><Plus size={14}/></button>
      </div>)}
      {!hotel&&<label className="block my-3">Cabin class<select className="bg-white w-full border border-gray-200 rounded-xl p-3 mt-1" value={cabin} onChange={e=>setCabin(e.target.value)}>{cabins.map(c=><option key={c}>{c}</option>)}</select></label>}
      <button className="ticket-submit w-full" type="button" onClick={()=>{setOpen(false);btn.current?.focus()}}>Done</button>
    </div>}
  </div>;
}
