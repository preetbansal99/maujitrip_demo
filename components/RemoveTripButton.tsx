"use client";
import {useState} from "react";
export default function RemoveTripButton({id}:{id:string}){
 const [confirm,setConfirm]=useState(false), [error,setError]=useState(""),[busy,setBusy]=useState(false);
 if(!confirm)return <button className="underline text-sm ml-2" onClick={()=>setConfirm(true)}>Remove</button>;
 return <span className="text-sm ml-2">Remove this saved trip? <button disabled={busy} className="underline" onClick={async()=>{setBusy(true);try{const r=await fetch("/api/plans/"+id,{method:"DELETE"}); if(!r.ok)throw Error();window.location.reload();}catch{setError("Could not remove this trip.");setBusy(false);}}}>Yes, remove</button>{" "}<button disabled={busy} className="underline" onClick={()=>setConfirm(false)}>Keep</button>{error&&<em role="alert">{error}</em>}</span>;
}
