import "@/app/hotels/hotels.css";
import Results from "./Results";
import type { Params } from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Params>}){
  return <Results params={await searchParams}/>;
}
