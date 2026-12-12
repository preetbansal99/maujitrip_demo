import "./Editorial.css";
import Link from "@/components/PageLink";
import Header from "./Header";
import Footer from "./Footer";
import {readInfo} from "@/lib/server/catalog";
import {snapshotDate} from "./CatalogResults";

const pages={
  terms:{title:"Terms & Conditions",categories:["terms"],note:"Check the provider’s current terms before booking a trip."},
  cancellation:{title:"Cancellations and refunds",categories:["flight","holiday","refund","bus"],note:"Check your booking terms first. Published estimates differ by product and supplier. This demo cannot cancel a booking, issue a refund or see your payment status."},
  agreement:{title:"User agreement",categories:["agreement"],note:"Planning a sample trip is not a contract with a carrier or a payment to MaujiTrip."},
  privacy:{title:"Privacy",categories:["privacy"],note:"Demo accounts store a username and a salted password hash. Saved trips and preferences are separate from the public catalogue. Do not share payment details or identity documents in the planner."},
  declaration:{title:"Traveller declaration",categories:["declaration"],note:"Confirm entry rules, permits and documentation for your own route and departure date."},
};

export default async function CatalogPolicy({section}:{section:keyof typeof pages}){
  const page=pages[section];
  const records=await readInfo("policies").catch(()=>[]);
  const rows=records.filter(x=>x.category&&page.categories.includes(x.category));
  return <>
    <Header />
    <main className="mt-read">
      <div className="mt-read-inner">
        <nav aria-label="Breadcrumb" className="mt-read-label">
          <Link href="/" className="mt-read-link">Home</Link> / {page.title}
        </nav>
        <h1>{page.title}</h1>
        <p className="mt-read-deck">{page.note}</p>
        {rows.length > 0 && <p className="mt-read-note">Demo summary · Reviewed {snapshotDate(rows[0].capturedAt)}</p>}
        <div className="mt-read-split mt-read-policy">
          {rows.length > 0 && <nav aria-label="On this page" className="mt-read-side">
            <h2>On this page</h2>
            {rows.map(row => <a key={row.slug} href={"#" + row.slug}>{row.heading}</a>)}
          </nav>}
          <section aria-label="MaujiTrip policy summary" className="mt-read-text">
            {rows.length ? rows.map(row => <article key={row.slug} id={row.slug} tabIndex={-1}>
              <h2>{row.heading}</h2>
              <p className="mt-read-body">{row.body}</p>
            </article>) : <p>Published policy details are unavailable. Consult the provider for current terms.</p>}
            <p className="mt-read-note">Summaries are for reference only. Current booking terms take precedence.{rows[0]?.sourceUpdatedMonth && " Source updated: " + rows[0].sourceUpdatedMonth + "."}</p>
            <Link href="/holidays" className="mt-read-action">Browse holiday packages</Link>
          </section>
        </div>
      </div>
    </main>
    <Footer />
  </>;
}
