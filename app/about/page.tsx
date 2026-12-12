import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StudioScrollReveal from "@/components/StudioScrollReveal";
import Link from "@/components/PageLink";
import { stories } from "../blog/stories";
import "@/components/Editorial.css";

export default function AboutPage() {
  return <>
    <Header />
    <main className="mt-read journeys">
      <StudioScrollReveal />
      <div className="mt-read-inner">
        <div className="mt-read-feature">
          <div>
            <p className="mt-read-label">About MaujiTrip · Independent demo</p>
            <h1>Start with a place.</h1>
            <p className="mt-read-deck">Compare flights, bus routes and places to stay. Then save a sample itinerary in the trip planner.</p>
            <div className="mt-read-links">
              <Link className="mt-read-action" href="/holidays">Browse holidays</Link>
              <Link className="mt-read-link" href="/planner">Try the planner</Link>
            </div>
          </div>
          <img src="/images/journeys/manali.webp" alt="" width="412" height="412" />
        </div>
        <div className="mt-read-split">
          <div className="mt-read-text">
            <section data-studio-reveal="about">
              <h2 data-reveal-item="0">What fits in a day?</h2>
              <p className="mt-read-body" data-reveal-item="1">A hill stay and a night on the backwaters can look close on a map. Check the journey between them before you decide how many nights to book. Our guides cover transfer times, meal plans and questions worth asking before you travel.</p>
              <Link className="mt-read-link" href="/blog" data-reveal-item="2">Read all {stories.length} travel guides</Link>
            </section>
            <section data-studio-reveal="about">
              <h2 data-reveal-item="0">Before you book</h2>
              <p className="mt-read-body" data-reveal-item="1">This catalogue is a snapshot. Confirm prices and availability with your provider. This demo cannot take payments, issue refunds or access an existing booking. Demo accounts are separate from official accounts.</p>
              <Link className="mt-read-link" href="/cancellation-refund" data-reveal-item="2">Review cancellation terms</Link>
            </section>
          </div>
          <nav aria-label="Popular destinations" className="mt-read-side">
            <h2>Popular destinations</h2>
            {["Manali", "Agra", "Goa", "Kerala", "Jaipur"].map(name =>
              <Link href={"/holidays?destination=" + name} key={name}>{name}</Link>)}
          </nav>
        </div>
      </div>
    </main>
    <Footer />
  </>;
}
