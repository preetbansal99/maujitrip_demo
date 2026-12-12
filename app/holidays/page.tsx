import Link from "@/components/PageLink";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {journeyParams} from "@/components/journeyData";
import HolidayPortrait from "@/components/HolidayPortrait";
import Destinations from "@/components/Destinations";
import {HolidaySearch} from "@/components/ServiceSearch";
import {packageRow,snapshotDate} from "@/components/CatalogResults";
import PackageGrid from "@/components/PackageGrid";
import Results from "./Results";
import {catalogQuery,readCatalog,readHomeCatalog,type Params} from "@/lib/server/catalog";

export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Params>}){
  const params=await searchParams;
  const q=catalogQuery(params);
  if(q.destination||q.theme||q.page>1||params.limit||q.from||q.to)return <Results params={params}/>;
  const [catalog,home]=await Promise.all([
    readCatalog("packages",catalogQuery({limit:"48"}),true).catch(()=>null),
    readHomeCatalog().catch(()=>null),
  ]);
  // Keep the standard pagination and error views for a missing or larger catalogue.
  if(!catalog?.items.length||!home||catalog.total>catalog.items.length)return <Results params={params}/>;
  const preferences=journeyParams(params);
  const areas=new Map(home.areas.map(x=>[x.title.split(",")[0].toLowerCase(),x.domestic]));
  const offers=home.offers.filter(x=>/holiday|package/i.test(x.category||""));
  return <div className="min-h-screen flex flex-col bg-white text-[#1f2937]">
    <Header/>
    <main className="flex-1 journeys">
      <HolidaySearch initial={preferences} examples={catalog.destinations.map(d=>d.name)} choices={catalog.categories}/>

      <section className="hl-index" id="trips">
        <h2>Explore every trip</h2>
        <p>See where each trip goes, what’s included and how the prices compare.</p>
        <PackageGrid saved={params.saved==="1"} preferences={preferences} rows={catalog.items.map(item=>({
          ...packageRow(item),
          domestic:item.domestic??(item.countries.length?item.countries.every(c=>/^india$/i.test(c)):areas.get(item.destination?.toLowerCase()||"")===1)
        }))}/>
        <p>{catalog.capturedAt&&"Listings as of "+snapshotDate(catalog.capturedAt)+". "}Not live availability. <Link className="underline" href="/planner">Try the trip planner</Link></p>
      </section>
      <section className="j-extra">
        <HolidayPortrait choices={catalog.categories}/>
        <div><h2>Where next?</h2>
          <p>Browse by travel style or bring your own wish list to the trip planner.</p>
          <Link className="j-cta" href="/planner">Plan my trip</Link>
          {offers.map(o=><details key={o.id}><summary>{o.title}</summary><p>{o.summary} {o.expiresOn&&"Listed until "+o.expiresOn+". "}Confirm eligibility with the provider.</p></details>)}
        </div>
      </section>
      <Destinations destinations={home.destinations} areas={home.areas}/>
    </main>
    <Footer/>
  </div>;
}
