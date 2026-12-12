import Link from "@/components/PageLink";
import { MapPin } from "lucide-react";
import type { HomeCatalog } from "@/lib/server/catalog";
import {journeyPhoto} from "./journeyData";

export default function Destinations({destinations,areas}:Pick<HomeCatalog,"destinations"|"areas">) {
  if(!destinations.length&&!areas.length)return null;
  const names=new Set(areas.map(a=>a.title.split(",")[0]));
  return <section aria-label="Trending destinations" className="home-destinations">
    {[1,0].map(domestic=>{
      const items=areas.filter(a=>a.domestic===domestic);
      if(!items.length)return null;
      const label=domestic?"Indian Holidays":"International Holidays";
      return <details className="j-places" key={label}>
        <summary>{label}<span>{items.length} places</span></summary>
        <ul aria-label={label}>
          {items.map(a=><li key={a.id}>
            <Link href={"/holidays/destinations/"+encodeURIComponent(a.slug)}>
              <img alt="" loading="lazy" src={journeyPhoto(a.slug)}/>
              <span><MapPin size={13}/>{a.title}</span>
            </Link>
          </li>)}
        </ul>
      </details>;
    })}
    {destinations.filter(d=>!names.has(d.name)).map(d=><Link key={d.name} href={"/holidays?destination="+encodeURIComponent(d.name)} className="inline-flex min-h-11 items-center px-4 font-semibold underline">{d.name} ({d.packagesCount})</Link>)}
  </section>;
}
