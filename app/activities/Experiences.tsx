"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import Link from "@/components/PageLink";

type Story = {
  title: string;
  photo: string;
  place: string;
  day: number;
  description: string;
  href: string;
};

export default function Experiences({ cards }: { cards: Story[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);
  const node = useRef<HTMLElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() { setReduced(query.matches); }
    sync();
    query.addEventListener("change", sync);
    const watch = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {threshold: .1})
      : null;
    if (node.current) watch?.observe(node.current);
    return () => { watch?.disconnect(); query.removeEventListener("change", sync); };
  }, []);

  const playing = visible && !paused && !reduced && cards.length > 1;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % cards.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [playing, cards.length]);

  const current = cards[index];
  return <section ref={node} className="ss-section j-feature act-stories" data-playing={playing}
    aria-roledescription="carousel" aria-label="A day on the trip"
    onFocusCapture={event => {if (event.target.matches(":focus-visible")) setPaused(true);}}>
    {cards.map((card, i) =>
      // eslint-disable-next-line @next/next/no-img-element
      <img key={card.place} className="j-backdrop" data-active={index === i}
        width={1200} height={720} alt="" loading="lazy" src={card.photo}/>
    )}
    <div aria-live={playing ? "off" : "polite"} aria-atomic="true">
      <div key={current.place} className="act-chapter">
        <span className="j-country">{current.place} · Day {current.day}</span>
        <h2>{current.title}</h2>
        <p>{current.description}</p>
      </div>
    </div>
    <Link className="v-pill" href={current.href}>View trip <span aria-hidden="true">↗</span></Link>
    {cards.length > 1 && <div className="j-tabs">
      {cards.map((card, i) => <button key={card.place} type="button" aria-pressed={index === i}
        onClick={() => { setIndex(i); setPaused(true); }}>{card.place}</button>)}
      {!reduced && <button type="button" aria-label={paused ? "Play slideshow" : "Pause slideshow"}
        onClick={() => setPaused(!paused)}>{paused ? <Play size={17}/> : <Pause size={17}/>}</button>}
    </div>}
  </section>;
}
