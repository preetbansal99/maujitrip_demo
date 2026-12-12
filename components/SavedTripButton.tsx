"use client";
import {useState} from "react";
import Link from "@/components/PageLink";
import type {TripPlan} from "@/lib/planner/engine";
export default function SavedTripButton({plan}:{plan:TripPlan}){
  const [needsLogin,setNeedsLogin]=useState(false);
  const [url,setUrl]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function save(){
    setBusy(true);setError("");setNeedsLogin(false);
    try{
      const {destination,days,pax,budgetInr,travelStyle}=plan;
      const fromCity="fromCity" in plan ? plan.fromCity : undefined;
      const r=await fetch("/api/plans",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({destination,days,pax,budgetInr,travelStyle,fromCity})});
      if(r.status===401)setNeedsLogin(true);
      const j=await r.json() as {url?:string;error?:string}; if(!r.ok || !j.url)throw Error(j.error||"Could not save.");
      setUrl(j.url);
    }catch(e){setError(e instanceof Error?e.message:"Could not save.");}finally{setBusy(false);}
  }
  return <div className="my-3"><button disabled={busy||!!url} onClick={save} className="rounded-lg bg-[#023341] px-4 py-2 text-sm font-semibold text-white disabled:opacity-70">{busy?"Saving…":url?"Trip saved":"Save trip"}</button>{" "}
    {url&&<Link className="underline text-sm font-semibold" href={url}>Open saved trip</Link>}
    {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {needsLogin&&<Link className="mt-2 inline-block text-sm font-semibold underline" href="/account">Log in or sign up</Link>}</div>;
}
