// Server reconstructs the canonical, demo-only quote. No raw transcript, arbitrary
// title, provider credentials, or browser-supplied price is written to the trip.
import { demoPackages, demoHotels, demoFlights, demoBuses, resolveCanonicalDestination } from "@/data/inventory";
import { buildRulePlan } from "./engine";
const origins = Array.from(new Set(["Delhi","New Delhi","Mumbai","Kolkata","Chennai","Bengaluru","Bangalore","Hyderabad","Ahmedabad","Pune","Jaipur","Lucknow","Chandigarh","Kochi","Panaji","Roorkee","Dehradun",...demoPackages.map(p=>p.startingFromCity),...demoFlights.flatMap(f=>[f.from,f.to]),...demoBuses.flatMap(b=>[b.from,b.to]),...demoHotels.map(h=>h.city)]));
const styles = ["Solo","Couple","Family","Friends","Group","Honeymoon","Adventure"];
export const validId=(v:string)=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export function canonicalPlan(value:unknown) {
  if (!value || typeof value!=="object" || Array.isArray(value)) return null;
  const x=value as Record<string,unknown>;
  const isInt=(v:unknown, min:number,max:number):v is number=>typeof v==="number" && Number.isSafeInteger(v)&&v>=min&&v<=max;
  if(typeof x.destination!=="string"||x.destination.length>64||!isInt(x.days,2,21)||!isInt(x.pax,1,20)||!isInt(x.budgetInr,1,100000000))return null;
  const destination=resolveCanonicalDestination(x.destination);
  if(!destination || !demoPackages.some(p=>p.destination===destination) && !demoHotels.some(h=>h.destination===destination)) return null;
  const travelStyle=styles.find(s=>s.toLowerCase()===String(x.travelStyle||"").toLowerCase());
  const fromCity=typeof x.fromCity==="string"?origins.find(v=>v.toLowerCase()===x.fromCity!.toString().trim().toLowerCase()):undefined;
  if(x.fromCity!=null && !fromCity) return null;
  return buildRulePlan({destination,days:x.days,pax:x.pax,budgetInr:x.budgetInr,travelStyle,fromCity});
}
