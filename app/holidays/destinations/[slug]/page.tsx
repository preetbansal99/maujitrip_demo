import {notFound} from "next/navigation";
import Results from "../../Results";
import {readDestination,type Params} from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function Destination({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<Params>}){
  const {slug}=await params;
  const record=readDestination(slug);
  // Do not resurrect unreviewed destination records or mismatched redirects.
  if(!record)notFound();
  return <Results params={{...await searchParams,destination:(record.destination||record.title).split(",")[0]}}/>;
}
