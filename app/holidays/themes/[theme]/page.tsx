import Results from "../../Results";
import type { Params } from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function HolidayThemePage({params,searchParams}:{params:Promise<{theme:string}>;searchParams:Promise<Params>}){
  return <Results params={{...await searchParams,theme:(await params).theme}}/>;
}
