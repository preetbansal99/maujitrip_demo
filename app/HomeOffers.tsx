"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "@/components/PageLink";
import type { HomeCatalog } from "@/lib/server/catalog";

const offerDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
});

const services = [
  { label: "All offers", category: "", href: "/" },
  { label: "Flight", category: "flight", href: "/flights" },
  { label: "Hotel", category: "hotel", href: "/hotels" },
  { label: "Bus", category: "bus", href: "/bus" },
  { label: "Holiday", category: "holiday", href: "/holidays" },
];

export default function HomeOffers({ offers }: Pick<HomeCatalog, "offers">) {
  const [active, setActive] = useState(services[0]);
  const strip = useRef<HTMLUListElement>(null);
  const visible = active.category ? offers.filter(o => o.category?.trim().toLowerCase() === active.category) : offers;

  function move(step: number) {
    const list = strip.current;
    if (!list || list.children.length < 2) return;
    // Measure the actual distance between items, including fractional gutters.
    const stride = list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;
    const end = list.scrollWidth - list.clientWidth;
    const left = step > 0 && list.scrollLeft >= end - 1 ? 0
      : step < 0 && list.scrollLeft < 1 ? end
      : list.scrollLeft + step * stride;
    list.scrollTo({ left });
  }

  return (
    <section className="journey-offers" id="offers" aria-labelledby="offers-heading">
      <div className="journey-heading">
        <h2 id="offers-heading">Travel offers</h2>
        {visible.length > 1 && (
          <div className="journey-steppers" data-count={visible.length}>
            <button type="button" aria-label="Previous offer" aria-controls="journey-deals" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
            <button type="button" aria-label="Next offer" aria-controls="journey-deals" onClick={() => move(1)}><ArrowRight size={19} /></button>
          </div>
        )}
      </div>
      <div className="journey-filters" role="group" aria-label="Filter offers by service">
        {services.map(s => (
          <button type="button" key={s.category} aria-pressed={s.category === active.category} aria-controls="journey-deals"
            onClick={() => { setActive(s); strip.current?.scrollTo({ left: 0, behavior: "instant" }); }}>
            {s.label}
          </button>
        ))}
      </div>
      <ul id="journey-deals" className="journey-deals" ref={strip} aria-live="polite">
        {visible.map(o => {
          const service = services.find(s => s.category === o.category?.trim().toLowerCase() && s.category);
          return (
            <li key={o.id}>
              <h3>{o.title}</h3>
              {o.summary && <p>{o.summary}</p>}
              {o.expiresOn && <time dateTime={o.expiresOn}>Listed until {offerDate.format(new Date(o.expiresOn))}</time>}
              {service && <Link href={service.href} className="journey-link" aria-label={"Browse " + service.category + " options for " + o.title}>
                Browse {service.category} options
              </Link>}
            </li>
          );
        })}
        {!visible.length && <li className="journey-no-deals" role="status">
          <p>No current {active.category} offers in this catalogue.</p>
          <Link className="journey-link" href={active.href}>Explore {active.category} options</Link>
        </li>}
      </ul>
      <p className="journey-note">Check eligibility with the provider. This demo doesn’t apply discounts.</p>
    </section>
  );
}
