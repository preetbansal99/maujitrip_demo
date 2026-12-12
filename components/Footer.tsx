import { Bus, Hotel, MapPinned, Plane, Search } from "lucide-react";
import Link from "@/components/PageLink";
import { footerLinks } from "@/data/site";
import Wordmark from "./Wordmark";

const directories = [
  { title: "Explore", links: [
    { label: "Destinations", href: "/holidays" },
    { label: "Experiences", href: "/activities" },
    { label: "Tour packages", href: "/packages" },
    { label: "Trip planner", href: "/planner" },
    { label: "Saved trips", href: "/planner/saved" },
  ] },
  ...footerLinks,
];

export default function Footer() {
  return <footer className="v-footer">
    <div className="v-footer-inner">
      <section className="v-footer-search">
        <div>
          <p>Trip finder</p>
          <h2>Where will you go next?</h2>
          <p>Find the right route, length of stay and price for your next holiday.</p>
        </div>
        <form role="search" aria-label="Search tour packages" action="/holidays" method="get">
          <input type="search" name="destination" placeholder="Enter a destination" aria-label="Destination"
            required pattern=".*\S.*" title="Enter the name of a destination" maxLength={120} />
          <button type="submit" className="v-pill">Search <span><Search size={18} aria-hidden="true" /></span></button>
        </form>
      </section>
      <div className="v-footer-columns">
        <div className="v-footer-intro">
          <Wordmark plain />
          <p>Compare routes, explore stays and build a trip with friends. This demo doesn’t take bookings or payments.</p>
          <nav aria-label="Travel search shortcuts">
            <Link href="/flights" aria-label="Flights"><Plane size={18} aria-hidden="true" /></Link>
            <Link href="/hotels" aria-label="Hotels"><Hotel size={18} aria-hidden="true" /></Link>
            <Link href="/bus" aria-label="Bus journeys"><Bus size={18} aria-hidden="true" /></Link>
            <Link href="/planner" aria-label="Plan a trip"><MapPinned size={18} aria-hidden="true" /></Link>
          </nav>
        </div>
        {directories.map(group => <nav key={group.title} aria-label={group.title + " links"}>
          <h3>{group.title}</h3>
          <ul>{group.links.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}</ul>
        </nav>)}
      </div>
      <div className="v-footer-base">
        <p>MaujiTrip · Independent demo</p>
        <Link href="/account">My account</Link>
        <Link href="#page-top" className="v-pill">Back to top <span aria-hidden="true"><span className="v-up" /></span></Link>
      </div>
      <div className="v-footer-name" aria-hidden="true">MaujiTrip</div>
    </div>
  </footer>;
}
