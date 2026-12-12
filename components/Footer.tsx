import Link from "@/components/PageLink";
import { footerLinks } from "@/data/site";

export default function Footer() {
  return <footer className="mauji-colophon">
    <div className="mauji-colophon-inner">
      <div className="mauji-colophon-lead">
        <div><small>MaujiTrip · Travel demo</small><p>Ready to map out a trip?</p></div>
        <Link href="/planner">Open trip planner</Link>
      </div>
      <div className="mauji-colophon-directory">
        <div>
          <h3>Know before you go</h3>
          <p>Browse published listings and try a sample itinerary. Confirm final prices, dates, and availability with your travel provider.</p>
        </div>
        {footerLinks.map(group => <nav key={group.title} aria-label={group.title+" links"}>
          <h3>{group.title}</h3>
          <ul>{group.links.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}</ul>
        </nav>)}
      </div>
      <div className="mauji-colophon-close"><p>Independent demo · No live bookings or payments.</p><Link href="/contact">Prepare an enquiry</Link></div>
    </div>
  </footer>;
}
