"use client";

import { createContext, useContext, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ArrowLeftRight, Search } from "lucide-react";
import JourneyIntro from "@/components/JourneyIntro";
import Link from "@/components/PageLink";
import { DateField } from "@/components/SearchControls";
import { useSuggestedDate } from "@/lib/browser-defaults";

type Route = { origin: string; destination: string };
const TravelDate = createContext<{ date: string; setDate: (value: string) => void }>({ date: "", setDate: () => {} });

// A date can be selected before a traveller follows a featured route or city.
// Carry that choice in ordinary links, including when opening a new tab.
export function BusDateScope({ departure, children }: { departure: string; children: ReactNode }) {
  const [date, setDate] = useState(departure);
  return <TravelDate.Provider value={{ date, setDate }}>{children}</TravelDate.Provider>;
}

export function BusLink({ query, ...props }: Omit<ComponentProps<"a">, "href"> & { query?: Record<string, string> }) {
  const { date } = useContext(TravelDate);
  const params = new URLSearchParams(query);
  if (date) params.set("departure", date);
  return <Link {...props} href={"/bus" + (params.size ? "?" + params : "") + "#routes"} />;
}

export default function BusSearch({ origin, destination, routes }: {
  origin: string; destination: string; routes: Route[];
}) {
  const suggested = origin || destination ? null :
    routes.find(route => route.origin === "Chennai" && route.destination === "Hyderabad") || routes[0];
  const [from, setFrom] = useState(origin || suggested?.origin || "");
  const [to, setTo] = useState(destination || suggested?.destination || "");
  const [error, setError] = useState("");
  const arrival = useRef<HTMLInputElement>(null);
  const { date, setDate } = useContext(TravelDate);
  const today = useSuggestedDate(0);
  const departure = from.trim().toLowerCase();
  const starts = [...new Set(routes.map(route => route.origin))];
  const matches = routes.filter(route => route.origin.toLowerCase() === departure);
  const arrivals = [...new Set((matches.length ? matches : routes).map(route => route.destination))];

  return <section className="mt-coach-search ticket-scene ticket-coach">
    <JourneyIntro section="Buses" scene="bus" primary="India" secondary="by road"
      deck="Choose your starting point and see where you can go by bus." compact />
    <form id="bus-search" action="/bus#routes" method="get" className="ticket" aria-label="Find bus routes"
      onSubmit={event => {
        if (departure === to.trim().toLowerCase()) {
          event.preventDefault();
          setError("Choose a different arrival city.");
          arrival.current?.focus();
        }
      }}>
      <datalist id="bus-departures">{starts.map(place => <option key={place} value={place}/>)}</datalist>
      <datalist id="bus-arrivals">{arrivals.filter(place => place.toLowerCase() !== departure).map(place =>
        <option key={place} value={place}/>)}</datalist>
      <div className="ticket-line">
        <div className="ticket-pair">
          <label className="ticket-field"><span>From</span>
            <input required pattern=".*\S.*" maxLength={120} list="bus-departures" name="from"
              placeholder="Departure city" autoComplete="off" value={from}
              onFocus={e => e.currentTarget.select()} onChange={e => { setError(""); setFrom(e.target.value); }}/>
          </label>
          <button type="button" aria-label="Swap cities" className="mt-swap ticket-swap"
            onClick={() => { setFrom(to); setTo(from); setError(""); }}><ArrowLeftRight size={17} aria-hidden="true"/></button>
          <label className="ticket-field"><span>To</span>
            <input required pattern=".*\S.*" maxLength={120} list="bus-arrivals" name="to" ref={arrival}
              placeholder="Arrival city" autoComplete="off" value={to} aria-invalid={Boolean(error)}
              aria-describedby={error ? "bus-error" : undefined}
              onFocus={e => e.currentTarget.select()} onChange={e => { setError(""); setTo(e.target.value); }}/>
          </label>
        </div>
        <DateField min={today} value={date || today} label="Travel date" name="departure" onChange={setDate}/>
        <button className="ticket-submit" type="submit"><Search size={18} aria-hidden="true"/>Search buses</button>
      </div>
      {error && <p role="alert" id="bus-error" className="ticket-note">{error}</p>}
    </form>
  </section>;
}
