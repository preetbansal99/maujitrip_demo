import "@/app/bus/bus.css";
import CatalogResults from "@/components/CatalogResults";
import type { Params } from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Params>}){
  return <CatalogResults kind="buses" params={await searchParams}/>;
}
