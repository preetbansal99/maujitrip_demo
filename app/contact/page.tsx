"use client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "@/components/PageLink";
import { useEffect, useRef, useState } from "react";
import "@/components/Editorial.css";

export default function ContactPage() {
  const [support, setSupport] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const preview = useRef<HTMLDivElement>(null);
  const reset = () => { setDraft(""); setStatus(""); };
  useEffect(() => { if (draft) preview.current?.focus(); }, [draft]);
  const topics = support ? ["Refund terms", "Cancellation", "Rescheduling", "Other question"] :
    ["Holiday packages", "Hotel stays", "Flights", "Bus journeys", "Refund terms"];

  return <>
    <Header />
    <main className="mt-read v-reading">
      <div className="v-info-hero">
        <nav aria-label="Breadcrumb"><Link href="/">Home</Link> / Contact</nav>
        <h1>Ask about <span>your trip</span></h1>
        <p>Draft a question to share with your travel provider.</p>
      </div>
      <div className="mt-read-inner">
        <div className="mt-read-split mt-read-contact">
          <aside className="mt-read-side">
            <p className="v-label">Trip enquiries</p>
            <h2>{support ? <>Already <span>booked?</span></> : <>Before you <span>enquire</span></>}</h2>
            <p>{support ? "Use the contact details on your original confirmation. This demo can’t see or change a reservation." :
              "Compare the itinerary, inclusions and transfer times before asking a provider to confirm availability and price."}</p>
            <Link href={support ? "/terms" : "/blog"}>{support ? "Review terms" : "Read travel guides"}</Link>
            <Link href="/planner">Trip planner</Link>
            <Link href="/cancellation-refund">Refund information</Link>
            <Link href="/about">About this demo</Link>
          </aside>
          <section aria-label="Draft an enquiry">
            <div className="mt-read-modes">
              {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={mode === support}
                onClick={() => { if (mode !== support) { setSupport(mode); reset(); } }}>
                {mode ? "Help & support" : "Sales enquiry"}
              </button>)}
            </div>
            <form className="mt-read-fields" autoComplete="off" onChange={reset} onSubmit={ev => {
              ev.preventDefault();
              if (!message.trim()) return;
              const entries = Array.from(new FormData(ev.currentTarget)).filter(([, value]) => String(value).trim());
              setDraft([support ? "Support question" : "Travel enquiry", ...entries.map(([key, value]) =>
                key + ": " + String(value).trim())].join("\n"));
              setStatus("");
            }}>
              <label>Enquiry type
                <select key={String(support)} name="Topic">{topics.map(x => <option key={x}>{x}</option>)}</select>
              </label>
              <label>Destination<input name="Destination" maxLength={60} placeholder="e.g. Jaipur" /></label>
              <label>Departure city<input name="From" maxLength={60} placeholder="e.g. Delhi" /></label>
              <label>Trip length<input name="Days" type="number" min="1" max="365" placeholder="Days" /></label>
              <label>Travel date<input name="Date" type="date" /></label>
              <label>Group size<select name="Group">
                {["2 to 4 people", "Solo", "5 to 9 people", "10 or more"].map(x => <option key={x}>{x}</option>)}
              </select></label>
              <label className="mt-read-full">Your question (required)
                <textarea rows={4} name="Message" maxLength={1000} required aria-describedby="draft-safety"
                  value={message} onChange={e => setMessage(e.target.value)}
                  placeholder={support ? "Which cancellation rules apply?" : "Which meals are included in this package?"} />
              </label>
              <p id="draft-safety" className="mt-read-full mt-read-note">This demo only prepares a draft. Leave out booking references, ID and payment details.</p>
              <button type="submit" className="mt-read-full mt-read-action" disabled={!message.trim()}>Preview draft</button>
              {draft && <div className="mt-read-full mt-read-preview" ref={preview} tabIndex={-1}>
                <h2>Your draft</h2>
                <p>{draft}</p>
                <button type="button" className="mt-read-link" onClick={async () => {
                  try { await navigator.clipboard.writeText(draft); setStatus("Copied. No message sent."); }
                  catch { setStatus("Select the text above to copy it manually."); }
                }}>Copy text</button>
                <p role="status">{status}</p>
              </div>}
            </form>
          </section>
        </div>
      </div>
        <section className="v-answers">
          <h2>Common <span>questions</span></h2>
          <div>
            <details>
              <summary>Who receives my enquiry?</summary>
              <p>Only you see it. Select “Preview draft”, copy the message and send it directly to your chosen provider.</p>
            </details>
            <details>
              <summary>Can I change an existing reservation?</summary>
              <p>Use the contact details in your booking confirmation. Check the <Link href="/cancellation-refund">cancellation and refund policy</Link> before requesting a change.</p>
            </details>
            <details>
              <summary>Can I plan without signing up?</summary>
              <p>Yes. Open the <Link href="/planner">trip planner</Link> and share a destination, travel dates and group size. You can leave your budget open.</p>
            </details>
            <details>
              <summary>Where is MaujiTrip based?</summary>
              <p>MaujiTrip lists its office in Sector 63, Noida, Uttar Pradesh.</p>
            </details>
          </div>
        </section>
    </main>
    <Footer />
  </>;
}
