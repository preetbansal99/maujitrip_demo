"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/components/PageLink";
import { journeyPhoto } from "@/components/journeyData";

type Card = {
  slug: string; title: string; intro: string; topic: string;
  category: string; image: string; tags: readonly string[];
};

export default function GuideList({ cards }: { cards: Card[] }) {
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const tags = Array.from(new Set(cards.flatMap(x => x.tags))).sort();
  const needle = q.trim().toLowerCase();
  const visible = cards.filter(c => (!filter || c.tags.includes(filter)) &&
    [c.title, c.topic, c.intro, c.category, ...c.tags].join(" ").toLowerCase().includes(needle));
  const [lead, ...others] = visible;

  return <>
    <form role="search" className="mt-read-search" onSubmit={ev => {
      ev.preventDefault();
      document.getElementById("guide-results")?.focus();
    }}>
      <input type="search" placeholder="Search by place or travel style" value={q}
        aria-label="Search guides" onChange={e => setQ(e.target.value)} />
      <select aria-label="Filter by topic" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All topics</option>
        {tags.map(tag => <option key={tag}>{tag}</option>)}
      </select>
      <button className="mt-read-action" type="submit">Search</button>
    </form>
    <div className="mt-read-count">
      <p role="status">{visible.length ? visible.length + (visible.length === 1 ? " guide" : " guides") : "No matching guides."}</p>
      {(q || filter) && <button type="button" className="mt-read-link" onClick={() => {
        setQ(""); setFilter("");
        document.querySelector<HTMLInputElement>(".mt-read-search input")?.focus();
      }}>Reset search</button>}
    </div>
    <section id="guide-results" tabIndex={-1} aria-label="Matching guides">
      {lead && <Link className="mt-read-feature mt-read-feature-link" href={"/blog/" + lead.slug}>
        <img width="412" height="412" src={journeyPhoto(lead.topic)} alt="" />
        <div>
          <p className="mt-read-label">{lead.topic} · {lead.category}</p>
          <h2>{lead.title}</h2>
          <p className="mt-read-body">{lead.intro}</p>
          <span className="mt-read-next">Read the guide <ArrowRight size={18} aria-hidden="true" /></span>
        </div>
      </Link>}
      <div className="mt-read-index">
        {others.map(s => <Link key={s.slug} href={"/blog/" + s.slug} className="mt-read-entry">
          <img width="112" height="112" src={journeyPhoto(s.topic)} loading="lazy" alt="" />
          <div>
            <p className="mt-read-label">{s.topic} · {s.category}</p>
            <h2>{s.title}</h2>
          </div>
        </Link>)}
      </div>
    </section>
  </>;
}
