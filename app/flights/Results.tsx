import { ArrowRight, ArrowUpRight, Plane } from "lucide-react";
import Hero from "@/components/Hero";
import Link from "@/components/PageLink";
import ServicePage from "@/components/studio-services/ServicePage";
import { journeyPhoto } from "@/components/journeyData";
import { catalogQuery, readCatalog, readInfo, type Params } from "@/lib/server/catalog";
import {
  decodeAirport, flightPath, getRoutes, preferences, routePath, type Preferences, type Route,
} from "./flights";
import "./flights.css";

type Catalogue = Awaited<ReturnType<typeof getRoutes>>;
type Corridor = { origin: string; destination: string };

function date(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

function RouteLine({ route }: { route: Route }) {
  return <>
    <span className="air-city">{route.origin}{route.fromCode && <small>{route.fromCode}</small>}</span>
    <span className="air-line" aria-hidden="true"><Plane size={16} strokeWidth={1.5} /></span>
    <span className="air-city">{route.destination}{route.toCode && <small>{route.toCode}</small>}</span>
  </>;
}

function RouteList({ routes, prefs = {} }: { routes: Route[]; prefs?: Preferences }) {
  return <ul className="air-list">
    {routes.map(route => <li key={route.id}>
      <Link href={routePath(route, prefs)} aria-label={route.title + " route details"}>
        <RouteLine route={route} /><ArrowUpRight size={18} aria-hidden="true" />
      </Link>
    </li>)}
  </ul>;
}

function FlightDirectory({ routes }: { routes: Route[] }) {
  // Use only routes with a known local photograph. The full list is text-first
  // rather than repeating the same thumbnail on every flight into Delhi.
  const picks = ["mumbai-to-goa", "bengaluru-to-delhi", "delhi-to-dubai"].flatMap(slug =>
    routes.filter(route => route.slug === slug));
  const origins = new Set(routes.map(r => r.origin));
  const destinations = new Set(routes.map(r => r.destination));
  return <>
    {picks.length > 0 && <section className="ss-section" aria-labelledby="air-picks">
      <div className="ss-heading" data-studio-reveal>
        <h2 id="air-picks" data-reveal-item="0">Where to land</h2>
        <p data-reveal-item="1"><Link className="ss-link" href="#flight-directory">See all {routes.length} routes <ArrowRight size={17} aria-hidden="true" /></Link></p>
      </div>
      <div className="ss-grid air-picks">
        {picks.map(route => <Link key={route.id} href={routePath(route)}>
          <div className="ss-photo"><img loading="lazy" width="720" height="600" alt="" src={journeyPhoto(route.destination)} /></div>
          <div className="air-caption" data-studio-reveal>
            <h3 data-reveal-item="0">{route.destination}<ArrowUpRight size={20} aria-hidden="true" /></h3>
            <p data-reveal-item="1">From {route.origin} · {route.fromCode} to {route.toCode}</p>
          </div>
        </Link>)}
      </div>
    </section>}
    <section className="ss-section" id="flight-directory" aria-labelledby="air-directory-title">
      <div className="ss-heading" data-studio-reveal>
        <h2 id="air-directory-title" data-reveal-item="0">Flight routes</h2>
        <p data-reveal-item="1">{origins.size} departure cities · {destinations.size} destinations</p>
      </div>
      <RouteList routes={routes.slice(0, 6)} />
      {routes.length > 6 && <details className="air-more">
        <summary>More routes ({routes.length - 6})</summary>
        <RouteList routes={routes.slice(6)} />
      </details>}
    </section>
  </>;
}

async function FlightGuide() {
  const faqs = (await readInfo("faqs").catch(() => [])).filter(faq => faq.category === "flight" && faq.body);
  const question = (item: typeof faqs[number]) =>
    <details key={item.slug} name="flight-faq">
      <summary>{item.heading}</summary><p>{item.body}</p>
    </details>;
  return <section className="ss-section air-guide" aria-labelledby="air-guide-title">
    <div className="ss-heading" data-studio-reveal>
      <h2 id="air-guide-title" data-reveal-item="0">Before you fly</h2>
      <p data-reveal-item="1">Check your ID, baggage allowance and check-in window with the airline.</p>
    </div>
    {faqs.length > 0 && <div>
      {faqs.slice(0, 5).map(question)}
      {faqs.length > 5 && <details className="air-more">
        <summary>More flight questions ({faqs.length - 5})</summary>
        {faqs.slice(5).map(question)}
      </details>}
    </div>}
  </section>;
}

function FlightLeg({ label, from, to, day, route, prefs, detail }: {
  label: "Outbound" | "Return"; from: string; to: string; day?: string;
  route?: Route; prefs: Preferences; detail: boolean;
}) {
  // On the return leg the departure preference is the original return date,
  // not the original outbound date. Keep the travellers, class and fare.
  const legPrefs = label === "Return"
    ? { ...prefs, trip: "oneway", departure: day || "", return: "" }
    : prefs;
  return <section className="air-leg" aria-label={label}>
    <h3>{label}{day && <span> · {date(day)}</span>}</h3>
    {route ? (detail && label === "Outbound"
      ? <div className="air-pair" role="group" aria-label={route.title}><RouteLine route={route} /></div>
      : <RouteList routes={[route]} prefs={legPrefs} />)
      : <p role="status">{label} route not listed: {from} to {to}.</p>}
  </section>;
}

export default async function Results({ params, corridor, catalogue }: {
  params: Params; corridor?: Corridor; catalogue?: Catalogue | null;
}) {
  const source = catalogue === undefined ? await getRoutes().catch(() => null) : catalogue;
  const routes = source?.routes || [];
  const query = catalogQuery(params);
  const from = decodeAirport(query.from);
  const to = decodeAirport(query.to);
  const prefs = preferences(params);
  const paired = !!(from && to);
  const round = paired && prefs.trip === "round";
  const searching = !!(from || to || query.destination || query.theme || params.limit || query.page > 1);
  const initial = { ...prefs, from, to };
  const lookup = (start: string, end: string) => readCatalog("flights", round
    ? catalogQuery({ from: start, to: end, limit: "48" })
    : { ...query, from: start, to: end }).catch(() => null);
  const [outbound, inbound] = await Promise.all([
    searching ? lookup(from, to) : null, round ? lookup(to, from) : null,
  ]);
  const matches = routes.filter(route => outbound?.items.some(item => item.id === route.id));
  const reverse = routes.find(route => route.id === inbound?.items[0]?.id);
  const unavailable = !source || (searching && !outbound) || (round && !inbound);
  const target = corridor?.destination || (matches.length === 1 ? matches[0].destination : null);
  const pageUrl = (page: number) => flightPath({
    ...initial, destination: query.destination, theme: query.theme, page: String(page), limit: String(query.limit),
  });

  return <ServicePage service="flights" intro={<Hero home={false} flights={routes} initial={initial} corridor={corridor} />}>
    {unavailable || !source.capturedAt || !routes.length
      ? <section className="ss-empty" role="status">
        <h2>{unavailable ? "Flight routes are temporarily unavailable." : "No flight routes have been published yet."}</h2>
        <Link className="ss-link" href="/holidays">Browse holiday packages <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>
      : searching ? <section className="ss-section" aria-labelledby="air-results">
        <div className="ss-heading">
          <h2 id="air-results">{round ? "Your round trip" : corridor ? "Route overview" : "Flight routes"}</h2>
          <p>{paired ? "Your travel dates and party size are preferences, not confirmed seats." : "Select a route to plan the journey."}</p>
        </div>
        {paired && (matches.length === 1 || round || corridor) ? <div className="air-legs">
          <FlightLeg label="Outbound" route={matches[0]} from={from} to={to} day={prefs.departure} prefs={prefs} detail={!!corridor} />
          {round && <FlightLeg label="Return" route={reverse} from={to} to={from} day={prefs.return} prefs={prefs} detail={false} />}
        </div> : matches.length ? <RouteList routes={matches} prefs={prefs} />
          : <div className="ss-empty" role="status">
            <h3>No matching routes</h3>
            <p>Try a different city or airport code. This list doesn’t cover every flight.</p>
          </div>}
        {!round && outbound && outbound.total > query.limit && <nav className="ss-pager" aria-label="Results">
          {query.page > 1 && <Link href={pageUrl(query.page - 1)}>Previous</Link>}
          <span>Page {query.page} of {Math.ceil(outbound.total / query.limit)}</span>
          {query.page * query.limit < outbound.total && <Link href={pageUrl(query.page + 1)}>Next</Link>}
        </nav>}
        <div className="air-actions">
          <Link className="ss-link" href="#flight-search">Change search</Link>
          <Link className="ss-link" href={flightPath({}, "flight-directory")}>{corridor ? "All flight routes" : "Clear filters"}</Link>
          {!matches.length && paired && <Link className="ss-link" href={flightPath({ ...prefs, to })}>Other departures to {to}</Link>}
        </div>
      </section> : <FlightDirectory routes={routes} />}
    <div className="air-note">
      <p>{source?.capturedAt && "Routes as of " + date(source.capturedAt) + ". "}For planning only. The catalogue doesn’t show live fares or sell tickets.</p>
      <Link className="v-pill" href={target ? "/planner?destination=" + encodeURIComponent(target) : "/planner"}>
        Plan my trip <span><ArrowUpRight size={18} aria-hidden="true" /></span>
      </Link>
    </div>
    {(!searching || corridor) && <FlightGuide />}
  </ServicePage>;
}
