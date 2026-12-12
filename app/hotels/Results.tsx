import { Plus } from "lucide-react";
import Link from "@/components/PageLink";
import ServicePage from "@/components/studio-services/ServicePage";
import { HotelSearch } from "@/components/ServiceSearch";
import { rupees, snapshotDate } from "@/components/CatalogResults";
import { journeyPhoto, journeyParams } from "@/components/journeyData";
import { catalogQuery, readCatalog, type Listing, type Params } from "@/lib/server/catalog";

const cityOf = (stay: Listing) => stay.city || stay.destination || "Other stays";

function stayOptions(params: Params) {
  // Keep only usable room, party and date preferences in links to other results.
  const dates = journeyParams({ departure: params.checkin, return: params.checkout });
  const options: Record<string, string> = {};
  if (dates.departure) options.checkin = dates.departure;
  if (dates.return && dates.return !== dates.departure) options.checkout = dates.return;
  const count = (key: string, low: number, high: number) => {
    const raw = params[key];
    if (typeof raw === "string" && /^\d{1,2}$/.test(raw)) {
      options[key] = String(Math.min(high, Math.max(low, Number(raw))));
    }
  };
  count("adults", 1, 9);
  const adults = Number(options.adults || 2);
  count("children", 0, 9 - adults);
  count("rooms", 1, adults);
  if (typeof params.property === "string" &&
    ["Hotels", "Homes & Villas", "Villas", "Homestays", "Resorts", "Apartments"].includes(params.property)) {
    options.property = params.property;
  }
  return options;
}

function Hotel({ item }: { item: Listing }) {
  return <article className="stay-hotel">
    <div>
      <h4>{item.title}</h4>
      {item.amenities.length > 0 && <p>{item.amenities.join(" · ")}</p>}
    </div>
    <div className="stay-rate">
      {item.priceInr == null
        ? <span>Ask the hotel for rates</span>
        : <><strong>{rupees(item.priceInr)}</strong> <span>{item.pricePerNight != null ? "per night" : item.priceBasis || "listed rate"}</span></>}
    </div>
    <details>
      <summary>Listing details<span className="sr-only"> for {item.title}</span><Plus aria-hidden="true" size={16}/></summary>
      {item.rating != null && <p>Listed rating: {item.rating}/5{item.reviewCount != null && " · " + item.reviewCount.toLocaleString("en-IN") + " reviews"}</p>}
      {item.taxNote && <p>{item.taxNote}</p>}
      <p>Confirm the room, final rate and cancellation terms with the hotel before travelling.</p>
    </details>
  </article>;
}

export default async function Results({ params }: { params: Params }) {
  const query = catalogQuery(params);
  const preferences = stayOptions(params);
  const initial = { destination: query.destination, ...preferences };
  const [data, options] = await Promise.all([
    readCatalog("hotels", query).catch(() => null),
    readCatalog("hotels", catalogQuery({ limit: "48" })).catch(() => null),
  ]);
  const all = options?.items || data?.items || [];
  const cities = [...new Set(all.flatMap(h => h.city || h.destination ? [cityOf(h)] : []))];
  const examples = [...new Set([...cities, ...all.map(h => h.title)])];
  const selected = cities.find(city => city.toLowerCase() === query.destination.toLowerCase());
  const filtered = !!(query.destination || query.from || query.to || query.theme);
  const lastPage = Math.ceil((data?.total || 0) / query.limit);
  const groups = new Map<string, Listing[]>();
  for (const item of data?.items || []) {
    const city = cityOf(item);
    if (!groups.has(city)) groups.set(city, []);
    groups.get(city)!.push(item);
  }

  function href(destination: string, page?: number) {
    const search = new URLSearchParams(preferences);
    if (destination) search.set("destination", destination);
    if (params.limit) search.set("limit", String(query.limit));
    if (page) {
      for (const key of ["from", "to", "theme"] as const) if (query[key]) search.set(key, query[key]);
      search.set("page", String(page));
    }
    return "/hotels" + (search.size ? "?" + search : "") + "#stays";
  }

  const dateIssue = (params.checkin && !preferences.checkin) || (params.checkout && !preferences.checkout);
  const empty = !data ? "We couldn’t load the hotel list."
    : !data.capturedAt ? "The hotel list isn’t available yet."
    : data.total ? "This page is beyond the last hotel."
    : filtered ? "No hotels match this search." : "No hotels are listed yet.";

  return <ServicePage service="hotels" intro={<HotelSearch initial={initial} examples={examples} key={JSON.stringify(initial)}/>}>
    <section id="stays" className="ss-section" aria-labelledby="stays-heading">
      {dateIssue && <p role="alert" className="stay-warning">Check your dates. Choose a check-out day after check-in.</p>}
      <div className="ss-heading" data-studio-reveal="">
        <h2 id="stays-heading" data-reveal-item="0">{selected ? "Hotels in " + selected : "Hotels and stays"}</h2>
        <p data-reveal-item="1">{data?.capturedAt && "Listed rates as of " + snapshotDate(data.capturedAt) + ". "}
          Dates, rooms and guests are for planning only. Check availability with the hotel.</p>
      </div>
      {cities.length > 0 && <nav className="ss-filters" aria-label="Filter hotels by destination">
        <Link href={href("")} aria-current={!filtered ? "page" : undefined}>All stays</Link>
        {cities.map(city => <Link key={city} href={href(city)} aria-current={selected === city ? "page" : undefined}>{city}</Link>)}
      </nav>}
      {!data || !data.capturedAt || !data.items.length
        ? <div className="ss-empty" role="status">
          <h3>{empty}</h3>
          {!data ? <Link className="ss-link" href={href(query.destination, query.page)}>Try again</Link>
            : data.total ? <Link className="ss-link" href={href(query.destination, 1)}>Back to the first page</Link>
            : filtered ? <Link className="ss-link" href={href("")}>Show all stays</Link>
            : <Link className="ss-link" href="/holidays">Browse holiday packages</Link>}
        </div>
        : <>
          <div className="stay-meta">
            <p role="status">{data.total} {data.total === 1 ? "hotel" : "hotels"} · Photos are illustrative</p>
            {(filtered || query.page > 1) && <Link className="ss-link" href={href("")}>Clear filters</Link>}
          </div>
          {[...groups].map(([city, hotels]) => (
            <section className="stay-city" key={city} aria-label={city}>
              <div className="ss-photo stay-scene">
                {/* Locally optimized WebPs, not photos of the named properties. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" alt="" width="640" height="440" src={journeyPhoto(city === "Bengaluru" ? "hotel" : city)}/>
                <h3>{city}</h3>
              </div>
              <div className="stay-list">
                {hotels.map(item => <Hotel key={item.id} item={item}/>)}
              </div>
            </section>
          ))}
          {lastPage > 1 && <nav className="ss-pager" aria-label="Results">
            {query.page > 1 && <Link rel="prev" href={href(query.destination, query.page - 1)}>Previous</Link>}
            <span>Page {query.page} of {lastPage}</span>
            {query.page < lastPage && <Link rel="next" href={href(query.destination, query.page + 1)}>Next</Link>}
          </nav>}
        </>}
      <div className="stay-next">
        <Link className="ss-action" href={selected ? "/planner?destination=" + encodeURIComponent(selected) : "/planner"}>Plan a trip</Link>
        <Link className="ss-link" href="/holidays">Browse holiday packages</Link>
      </div>
    </section>
  </ServicePage>;
}
