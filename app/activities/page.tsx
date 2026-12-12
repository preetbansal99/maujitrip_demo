import "@/app/activities/activities.css";
import CatalogResults from "@/components/CatalogResults";
import type { Params } from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Params>}){
  return <div className="mt-activities"><CatalogResults kind="activities" params={await searchParams}/></div>;
}
