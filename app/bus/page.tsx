import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "@/components/PageLink";
import { journeyParams, journeyPhoto } from "@/components/journeyData";
import ServicePage from "@/components/studio-services/ServicePage";
import { catalogQuery, readCatalog, type Params } from "@/lib/server/catalog";
import BusSearch, { BusDateScope, BusLink } from "./BusSearch";
import "./bus.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Bus routes in India | MaujiTrip Studio",
  description: "Explore published city-to-city bus routes across India and plan your next journey.",
};

const highlights = ["delhi-to-manali", "mumbai-to-goa", "jaipur-to-udaipur"];

function printDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

// Offer onward discovery only when the catalogue actually covers the arrival city.
// The bus departure is not a check-in date: an overnight journey could arrive later.
async function ArrivalIdeas({ city }: { city: string }) {
  const query = catalogQuery({ destination: city, limit: "1" });
  const [stays, trips] = await Promise.all([
    readCatalog("hotels", query).catch(() => null),
    readCatalog("packages", query).catch(() => null),
  ]);
  if (!stays?.total && !trips?.total) return null;
  const suffix = "?destination=" + encodeURIComponent(city);
  return <nav className="bus-actions bus-onward" aria-label={"Explore " + city}>
    {Boolean(stays?.total) && <Link className="ss-link" href={"/hotels" + suffix}>
      Stays in {city} <ArrowUpRight size={17} aria-hidden="true"/>
    </Link>}
    {Boolean(trips?.total) && <Link className="ss-link" href={"/holidays" + suffix}>
      Trips including {city} <ArrowUpRight size={17} aria-hidden="true"/>
    </Link>}
  </nav>;
}

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = catalogQuery(params);
  const { from, to, destination, theme, page, limit } = query;
  const { departure = "" } = journeyParams(params);
  const [results, index] = await Promise.all([
    readCatalog("buses", query).catch(() => null),
    readCatalog("buses", catalogQuery({ limit: "48" })).catch(() => null),
  ]);
  const routes = (index?.items || []).flatMap(item => item.origin && item.destination
    ? [{ origin: item.origin, destination: item.destination, slug: item.slug }] : []);
  const cities = [...new Set(routes.map(route => route.origin))].sort();
  const featured = highlights.flatMap(slug => routes.filter(route => route.slug === slug));
  const filtered = Boolean(from || to || destination || theme);
  const showPicks = !filtered && page === 1 && featured.length > 0;
  const activeCity = cities.find(city => city.toLowerCase() === from.toLowerCase());
  const selected = results?.total === 1 && from && to ? results.items[0] : null;
  const reverse = selected && routes.find(route => route.origin === selected.destination && route.destination === selected.origin);
  const pageQuery = (next: number) => ({
    ...(from && { from }), ...(to && { to }), ...(destination && { destination }),
    ...(theme && { theme }), limit: String(limit), page: String(next),
  });

  return <BusDateScope departure={departure}>
    <ServicePage service="bus" intro={<BusSearch origin={from} destination={to}
      routes={routes.map(({ origin, destination }) => ({ origin, destination }))}/>}>
      {showPicks && <section className="ss-section" aria-labelledby="bus-picks">
        <div className="ss-heading bus-featured-heading" data-studio-reveal>
          <h2 id="bus-picks" data-reveal-item="0">Routes to explore</h2>
          <p data-reveal-item="1">
            <Link className="ss-link" href="#routes">See all {index?.total} routes <ArrowRight size={17} aria-hidden="true"/></Link>
          </p>
        </div>
        <div className="ss-grid bus-picks">
          {featured.map(({ origin, destination, slug }) =>
            <BusLink key={slug} query={{ from: origin, to: destination }}>
              <div className="ss-photo">
                <img src={journeyPhoto(destination)} width={640} height={450} loading="lazy" alt=""/>
              </div>
              <div className="bus-caption" data-studio-reveal>
                <h3 data-reveal-item="0">{origin} to {destination}<ArrowUpRight size={22} aria-hidden="true"/></h3>
              </div>
            </BusLink>)}
        </div>
      </section>}

      <section className="ss-section" id="routes" aria-labelledby="bus-results">
        {params.departure && !departure && <p role="alert" className="bus-date-warning">Choose a valid travel date.</p>}
        <div className="ss-heading" data-studio-reveal>
          <h2 id="bus-results" data-reveal-item="0">{selected?.title || (activeCity && !to ? "Buses from " + activeCity : "Bus routes")}</h2>
          {results?.capturedAt && <p data-reveal-item="1">
            {departure && <span>Travel preference: <time dateTime={departure}>{printDate(departure)}</time>. </span>}
            {selected ? "Check departure times, boarding points, seats and fares with the operator."
              : "Routes only. Schedules, fares and seats aren’t live."}
          </p>}
        </div>

        {!results?.capturedAt || !results.items.length ? <div role="status" className="ss-empty">
          <p>{!results ? "The bus route guide is temporarily unavailable."
            : !results.capturedAt ? "The bus route guide isn’t available yet."
            : page > 1 && results.total ? "There are no more routes on this page."
            : filtered ? "No matching bus routes in this guide."
            : "There are no published bus routes yet."}</p>
          <div className="bus-actions">
            {page > 1 && !!results?.total && <BusLink className="ss-link" query={pageQuery(1)}>Back to page 1</BusLink>}
            {activeCity && to && <BusLink className="ss-link" query={{ from: activeCity }}>All routes from {activeCity}</BusLink>}
            {(filtered || page > 1) && <BusLink className="ss-link">Clear filters</BusLink>}
            <Link className="ss-link" href="#bus-search">Edit search</Link>
            <Link className="ss-link" href="/holidays">Browse holidays</Link>
          </div>
        </div> : selected ? <div className="bus-actions">
          <Link className="ss-action" href={"/planner?destination=" + encodeURIComponent(selected.destination || to)}>
            Open trip planner <ArrowUpRight size={18} aria-hidden="true"/>
          </Link>
          {reverse && <BusLink className="ss-link" query={{ from: reverse.origin, to: reverse.destination }}>Reverse route</BusLink>}
          <Link className="ss-link" href="#bus-search">Edit search</Link>
          <BusLink className="ss-link">All routes</BusLink>
        </div> : <>
          <nav aria-label="Departure cities" className="ss-filters">
            <BusLink aria-current={!filtered ? "page" : undefined}>All cities</BusLink>
            {cities.map(city => <BusLink key={city} aria-current={city === activeCity && !to ? "page" : undefined}
              query={{ from: city }}>{city}</BusLink>)}
          </nav>
          <div className="bus-meta">
            <span>{results.total} {results.total === 1 ? "route" : "routes"}</span>
            <Link className="ss-link" href="/planner">Try the trip planner <ArrowUpRight size={17} aria-hidden="true"/></Link>
          </div>
          <ul className="bus-route-list">
            {results.items.map(item => <li key={item.id}>
              <BusLink query={{ from: item.origin || "", to: item.destination || "" }} aria-label={item.title}>
                <span>{item.origin}</span>
                <ArrowRight size={18} aria-hidden="true"/>
                <span>{item.destination}</span>
                <ArrowUpRight size={19} aria-hidden="true"/>
              </BusLink>
            </li>)}
          </ul>
          {results.total > limit && <nav className="ss-pager" aria-label="Bus route pages">
            {page > 1 && <BusLink query={pageQuery(page - 1)}>Previous</BusLink>}
            <span>Page {page} of {Math.ceil(results.total / limit)}</span>
            {page * limit < results.total && <BusLink query={pageQuery(page + 1)}>Next</BusLink>}
          </nav>}
        </>}
        {results?.capturedAt && <p className="bus-snapshot">Routes listed by MaujiTrip on {printDate(results.capturedAt)}.</p>}
        {selected?.destination && <ArrivalIdeas city={selected.destination} />}
      </section>
    </ServicePage>
  </BusDateScope>;
}
