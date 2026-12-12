import Link from "@/components/PageLink";
import { Plane } from "lucide-react";
import type {HomeCatalog} from "@/lib/server/catalog";
import {tripPhoto} from "./tripPhotos";
import "@/app/pixel-home.css";
export default function TopRoutes({flights}:Pick<HomeCatalog,"flights">) {
  if(!flights.length)return null;
  return <section aria-labelledby="routes-heading" className="mt-width mt-routes home-air-routes">
    <h2 id="routes-heading" className="mt-title">Top Flight Routes
      <svg className="route-tail" aria-hidden="true" viewBox="0 0 200 42"><path d="M1 16 Q22 42 80 26 T184 12" fill="none" stroke="currentColor" strokeDasharray="2 3" strokeWidth="1.4"/><Plane color="#d44309" fill="#d44309" x="174" width="24" height="24" transform="rotate(39 186 12)"/></svg>
    </h2>
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {flights.map(r=><li key={r.id}><Link href={"/flights?"+new URLSearchParams({from:r.fromCode||r.origin,to:r.toCode||r.destination})}>
        <img alt="" loading="lazy" width="48" height="48" src={tripPhoto(({BOM:"beach",BLR:"heritage",HYD:"family",CCU:"temple"} as Record<string,string>)[r.fromCode??""]??"agra")}/>
        <div><span>{r.fromCode??r.origin} <Plane fill="currentColor" size={17} aria-label="to"/> {r.toCode??r.destination}</span>
         <small>{r.origin} – {r.destination}</small></div>
      </Link></li>)}
    </ul>
  </section>;
}
