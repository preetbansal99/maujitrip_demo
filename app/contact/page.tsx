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
    <main className="mt-read">
      <div className="mt-read-inner">
        <h1>Ask about your trip</h1>
        <p className="mt-read-deck">Draft a question, then copy it to your travel provider. This demo never sends your details.</p>
        <div className="mt-read-split mt-read-contact">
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
              preview.current?.focus();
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
              <p id="draft-safety" className="mt-read-full mt-read-note">Don’t enter passwords, booking references, identity documents or payment information.</p>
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
          <aside className="mt-read-side">
            <h2>{support ? "Already booked?" : "Before you enquire"}</h2>
            <p>{support ? "Use the contact details on your original confirmation. This demo can’t see or change a reservation." :
              "Compare the itinerary, inclusions and transfer times before asking a provider to confirm availability and price."}</p>
            <Link href={support ? "/terms" : "/blog"}>{support ? "Review terms" : "Read travel guides"}</Link>
            <Link href="/planner">Trip planner</Link>
            <Link href="/cancellation-refund">Refund information</Link>
            <Link href="/about">About this demo</Link>
            <p className="mt-read-note">Published office location: Sector 63, Noida, Uttar Pradesh</p>
          </aside>
        </div>
      </div>
    </main>
    <Footer />
  </>;
}
