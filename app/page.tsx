import Link from "@/components/PageLink";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Footer from "@/components/Footer";
import { duration, rupees, snapshotDate } from "@/components/CatalogResults";
import { tripPhoto } from "@/components/tripPhotos";
import { readHomeCatalog, type HomeCatalog } from "@/lib/server/catalog";
import HomeOffers from "./HomeOffers";
import "./home-edition.css";

export const dynamic = "force-dynamic";

function FeaturedTrips({ featured, categories }: Pick<HomeCatalog, "featured" | "categories">) {
  const date = featured[0]?.capturedAt;
  return (
    <section aria-labelledby="catalog-heading">
      <div className="journey-heading">
        <h2 id="catalog-heading">Holiday packages</h2>
        <Link className="journey-link" href="/holidays">Browse all packages</Link>
      </div>
      <div className="journey-trips">
        {featured.map(item => {
          // Use the aircraft crop, not a photo of a tropical resort, for the Dubai city break.
          const cityBreak = item.destination === "Dubai";
          return (
            <Link key={item.id} href={"/holidays/packages/" + encodeURIComponent(item.slug)}>
              <div className="journey-frame">
                {/* Local, pre-compressed illustrations. No remote image service or runtime resizing. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" alt="" width={cityBreak ? 1254 : 412} height={cityBreak ? 411 : 412}
                  className={cityBreak ? "journey-aircraft" : undefined}
                  src={cityBreak ? "/images/trips/flight-cover.webp" : tripPhoto(item.destination || item.slug)} />
              </div>
              <span className="journey-duration">{duration(item)}</span>
              <h3>{item.title}</h3>
              {item.places.length > 0 && <p className="journey-stops">{item.places.join(" · ")}</p>}
              <p className="journey-rate">
                {item.priceInr == null ? "Check price with provider" : item.pricePerPerson != null
                  ? <>From <strong>{rupees(item.priceInr)}</strong> per person</>
                  : <>{item.priceBasis || "Listed price"} <strong>{rupees(item.priceInr)}</strong></>}
              </p>
            </Link>
          );
        })}
      </div>
      {date && <p className="journey-note">Listed {snapshotDate(date)}. Images are illustrative. Confirm prices and dates with the provider.</p>}
      {categories.length > 0 && (
        <nav className="journey-themes" aria-labelledby="category-heading">
          <h3 id="category-heading">Browse by theme</h3>
          {categories.map(c => <Link key={c.id} href={c.href}>{c.title}</Link>)}
        </nav>
      )}
    </section>
  );
}

function RouteList({ flights }: Pick<HomeCatalog, "flights">) {
  return (
    <section aria-labelledby="routes-heading">
      <div className="journey-heading">
        <h2 id="routes-heading">Flight routes</h2>
        <Link className="journey-link" href="/flights">Search flights</Link>
      </div>
      <ul className="journey-routes">
        {flights.map(r => (
          <li key={r.id}>
            <Link href={"/flights?" + new URLSearchParams({ from: r.fromCode || r.origin, to: r.toCode || r.destination })}>
              <span>{r.origin} to {r.destination}</span>
              {r.fromCode && r.toCode && <small>{r.fromCode} – {r.toCode}</small>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DestinationIndex({ areas, destinations }: Pick<HomeCatalog, "areas" | "destinations">) {
  const known = new Set(areas.map(area => area.title.split(",")[0]));
  const other = destinations.filter(d => !known.has(d.name));
  return (
    <section className="journey-index" aria-labelledby="places-heading">
      <h2 id="places-heading">Destinations</h2>
      <div>
        {[1, 0].map(domestic => {
          const entries = areas.filter(area => area.domestic === domestic)
            .sort((a, b) => a.title.localeCompare(b.title, "en"));
          if (!entries.length) return null;
          return (
            <nav key={domestic} aria-label={domestic ? "Indian holidays" : "International holidays"}>
              <h3>{domestic ? "India" : "International"}</h3>
              <ul>{entries.map(area => (
                <li key={area.id}>
                  <Link href={"/holidays/destinations/" + encodeURIComponent(area.slug)} title={area.title}>
                    {area.title.split(",")[0]}
                  </Link>
                </li>
              ))}</ul>
            </nav>
          );
        })}
        {other.length > 0 && (
          <nav className="journey-other" aria-label="More destinations">
            {other.map(d => <Link key={d.name} href={"/holidays?destination=" + encodeURIComponent(d.name)}>{d.name} ({d.packagesCount})</Link>)}
          </nav>
        )}
      </div>
    </section>
  );
}

function TravelFAQ({ faqs }: Pick<HomeCatalog, "faqs">) {
  return (
    <section className="journey-faq" aria-labelledby="faq-heading">
      <div>
        <h2 id="faq-heading">Frequently asked questions</h2>
        <Link className="journey-link" href="/contact">Travel support</Link>
      </div>
      <div>
        {faqs.map(f => (
          <details key={f.slug}>
            <summary>{f.heading}</summary>
            <div>
              <p>{f.body}</p>
              <p className="journey-note">MaujiTrip FAQ · {snapshotDate(f.capturedAt)}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const home = await readHomeCatalog().catch(() => null);
  return (
    <div className="min-h-screen flex flex-col bg-[#fbf8f1] text-[#17322c]">
      <Header />
      <main className="flex-1">
        <Hero flights={home?.flights ?? []} />
        <div className="home-edition">
          {home?.featured.length ? <FeaturedTrips featured={home.featured} categories={home.categories} />
            : <p role="status">The holiday catalogue is temporarily unavailable. You can still try the sample planner.</p>}
          <section className="journey-plan" aria-label="Trip planner">
            <h2>How far will your budget go?</h2>
            <p>Tell us where you’re going, how many days you have and what you’d like to spend. Try a sample itinerary in English or Hinglish.</p>
            <Link href="/planner">Open AI Trip Planner</Link>
          </section>
          {!!home?.flights.length && <RouteList flights={home.flights} />}
          {!!home?.offers.length && <HomeOffers offers={home.offers} />}
          {home && (home.areas.length > 0 || home.destinations.length > 0)
            && <DestinationIndex areas={home.areas} destinations={home.destinations} />}
          {!!home?.faqs.length && <TravelFAQ faqs={home.faqs} />}
        </div>
      </main>
      <Footer />
    </div>
  );
}
