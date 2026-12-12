import CatalogResults from "@/components/CatalogResults";
import type { Params } from "@/lib/server/catalog";

export default function Results({params}:{params:Params}){
  return <CatalogResults kind="packages" params={params}/>;
}
