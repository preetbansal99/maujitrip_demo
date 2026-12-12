import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import JourneyIntro from "@/components/JourneyIntro";
import JourneyHeart from "@/components/JourneyHeart";
import Link from "@/components/PageLink";
import ServicePage from "@/components/studio-services/ServicePage";
import { journeyParams, withPreferences } from "@/components/journeyData";
import { readCatalog, catalogQuery, type Params } from "@/lib/server/catalog";
import { snapshotDate } from "@/components/CatalogResults";
import { featuredExperiences } from "./itineraries";
import Experiences from "./Experiences";
import "./activities.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Local experiences | MaujiTrip Studio" };

type Experience = ReturnType<typeof featuredExperiences>[number];

function ActivityCard({ activity }: { activity: Experience }) {
  const [trip, ...others] = activity.trips;
  return <article className="act-card">
    <Link href={trip.href}>
      <div className="ss-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={activity.photo} width={780} height={585} loading="lazy" alt=""/>
        <span className="j-place">{activity.area}</span>
      </div>
      <h3>{activity.title}<ArrowUpRight aria-hidden="true" size={19}/></h3>
      <p>{trip.name}{trip.days && <> · {trip.days}&nbsp;days</>}</p>
    </Link>
    <JourneyHeart title={trip.name} slug={trip.slug}/>
    {others.length > 0 && <details className="act-others">
      <summary>{others.length} more {others.length === 1 ? "trip" : "trips"} with this activity<ChevronDown size={15} aria-hidden="true"/></summary>
      {others.map(other => <Link key={other.slug} href={other.href}>
        <span>{other.name}{other.days && <> · {other.days}&nbsp;days</>}</span><ArrowUpRight size={16} aria-hidden="true"/>
      </Link>)}
    </details>}
  </article>;
}

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { destination } = catalogQuery(params);
  const preferences = journeyParams(params);
  const catalogue = await readCatalog("packages", catalogQuery({limit: "48"}), true).catch(() => null);
  const items = catalogue?.items ?? [];
  const all = featuredExperiences(items, "", preferences);
  const results = destination ? featuredExperiences(items, destination, preferences) : all;
  const places = [...new Set(all.map(item => item.destination))].sort();
  const selectedPlace = places.find(place => place.toLowerCase() === destination.toLowerCase());
  const clear = withPreferences("/activities", preferences) + "#ideas";
  const stories = results.flatMap(item => {
    const trip = item.trips.find(t => t.chapter?.description);
    if (!trip?.chapter?.description) return [];
    return [{
      title: item.title, place: item.destination, photo: item.photo, day: trip.chapter.day,
      description: trip.chapter.description, href: trip.href,
    }];
  });

  return <ServicePage service="activities" intro={
    <JourneyIntro primary="Local" secondary="experiences" scene="munnar" section="Experiences" compact
      deck="Pick a day on the river or a night in the dunes. Find the journey that includes it.">
      <form action="/activities#ideas" method="get" className="j-lookup" role="search" aria-label="Find experiences">
        <Search size={19} aria-hidden="true"/>
        <input type="search" name="destination" list="activity-places" aria-label="Destination or activity"
          placeholder="Place or activity" maxLength={120} defaultValue={destination}/>
        <datalist id="activity-places">{places.map(place => <option key={place} value={place}/>)}</datalist>
        {Object.entries(preferences).map(([key,value]) => <input key={key} type="hidden" name={key} value={value}/>)}
        <button type="submit">Search <ArrowUpRight size={16} aria-hidden="true"/></button>
      </form>
    </JourneyIntro>
  }>
    <section className="ss-section act-results" id="ideas" aria-labelledby="activity-heading">
      <div className="ss-heading" data-studio-reveal="editorial">
        <h2 data-reveal-item="0" id="activity-heading">On the itinerary</h2>
        <p data-reveal-item="1">These experiences come with holiday packages, not separate tickets.</p>
      </div>
      {!!places.length && <nav className="ss-filters" aria-label="Filter experiences by destination">
        <Link href={clear} aria-current={!destination ? "page" : undefined}>All places</Link>
        {places.map(place => <Link key={place}
          href={withPreferences("/activities?destination=" + encodeURIComponent(place), preferences) + "#ideas"}
          aria-current={place === selectedPlace ? "page" : undefined}>
          {place}
        </Link>)}
      </nav>}
      {results.length ? <>
        <div className="act-line">
          <p role="status">{results.length} {results.length === 1 ? "experience" : "experiences"}{destination && <> for “{destination}”</>}</p>
          {destination ? <Link href={clear} className="ss-link">Clear search</Link>
            : <Link href={withPreferences("/holidays?saved=1", preferences)} className="ss-link">View favourites</Link>}
        </div>
        <div className="ss-grid act-grid">
          {results.map(activity => <ActivityCard key={activity.title} activity={activity}/>)}
        </div>
        <p className="act-note">{catalogue?.capturedAt && <>Listings as of {snapshotDate(catalogue.capturedAt)}. </>}Photos are illustrative. Check availability and entry fees with the operator.</p>
      </> : <div className="ss-empty" role="status">
        <h3>{!catalogue ? "We couldn’t load the trips" : "No experiences found"}</h3>
        {!catalogue ? <Link className="ss-link" href={clear}>Try again</Link>
          : all.length && destination ? <>
            <p>No package activities match “{destination}”. Try a destination or search for a cruise.</p>
            <Link href={clear} className="ss-link">Clear search</Link>
          </> : <Link href={withPreferences("/holidays", preferences)} className="ss-link">Explore all trips</Link>}
      </div>}
    </section>
    {!destination && stories.length > 0 && <Experiences cards={stories}/>}
    <section className="ss-section act-before">
      <div className="ss-heading" data-studio-reveal="faq">
        <h2 data-reveal-item="0">Before you <span>set off</span></h2>
        <Link className="v-pill" href={selectedPlace ? "/planner?destination=" + encodeURIComponent(selectedPlace) : "/planner"} data-reveal-item="1">
          Plan my trip <span><ArrowUpRight size={18} aria-hidden="true"/></span>
        </Link>
      </div>
      <div>
        <details name="act-faq"><summary>How do I find an activity in a trip?</summary>
          <p>Open the trip, read the day plan, then check Inclusions &amp; Exclusions. Some stops are optional.</p>
        </details>
        <details name="act-faq"><summary>Can I book an activity on its own?</summary>
          <p>No. These are ideas for planning a trip. Ask the operator about individual tickets and available dates.</p>
        </details>
        <details name="act-faq"><summary>Are entry fees included?</summary>
          <p>Not always. A jeep ride to a fort, for example, doesn’t include a park safari. Check the trip details before deciding.</p>
        </details>
      </div>
    </section>
  </ServicePage>;
}
