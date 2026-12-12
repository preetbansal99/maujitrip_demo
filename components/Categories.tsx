import Link from "@/components/PageLink";
import { ArrowUpRight } from "lucide-react";
import type {HomeCatalog} from "@/lib/server/catalog";

import {tripPhoto} from "./tripPhotos";
export default function Categories({categories}:Pick<HomeCatalog,"categories">) {
  if(!categories.length)return null;
  return <section aria-labelledby="category-heading" className="mt-width mt-themes">
    <h2 id="category-heading" className="mt-title">Holiday Category</h2>
    <p className="text-center">Choose a holiday to suit your travel style</p>
    <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {categories.map(c=><li key={c.id}>
        <Link href={c.href}>
          <img alt="" loading="lazy" src={tripPhoto(c.id)}/>
          {!!c.packagesCount&&<small>{c.packagesCount} {c.packagesCount===1?"Trip":"Trips"}</small>}
          <span><b>{c.title}</b></span>
          <i><ArrowUpRight size={20} aria-hidden="true"/></i>
        </Link>
      </li>)}
    </ul>
  </section>;
}
