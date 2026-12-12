import { journeyParams } from "@/components/journeyData";
import { catalogQuery, readCatalog, type HomeCatalog, type Params } from "@/lib/server/catalog";

export type Route = HomeCatalog["flights"][number] & { slug: string };
export type Preferences = Record<string, string>;

// Do not derive slugs from labels: city aliases and routes without an airport
// code (e.g. Toronto) must round-trip through the published catalogue.
export async function getRoutes() {
  const { items, capturedAt, total } = await readCatalog("flights", catalogQuery({ limit: "48" }));
  for (let page = 2; items.length < total; page++) {
    const next = await readCatalog("flights", catalogQuery({ page: String(page), limit: "48" }));
    if (!next.items.length) break;
    items.push(...next.items);
  }
  const routes: Route[] = items.flatMap(({ id, slug, title, origin, destination, fromCode, toCode }) =>
    origin && destination ? [{ id, slug, title, origin, destination, fromCode, toCode }] : []
  );
  return { routes, capturedAt };
}

export function preferences(params: Params): Preferences {
  const clean = journeyParams(params);
  delete clean.flex;
  if (params.trip === "oneway" || params.trip === "round") clean.trip = params.trip;
  if (clean.trip !== "round") delete clean.return;
  if (typeof params.cabin === "string" && ["Economy", "Premium Economy", "Business", "First Class"].includes(params.cabin)) clean.cabin = params.cabin;
  if (typeof params.fare === "string" && ["Regular", "Student", "Armed Forces", "Senior Citizen"].includes(params.fare)) clean.fare = params.fare;
  if (typeof params.infants === "string" && /^\d$/.test(params.infants)) clean.infants = params.infants;
  return clean;
}

export function flightPath(params: Params = {}, anchor = "ss-content") {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value) search.set(key, value);
  }
  return "/flights" + (search.size ? "?" + search : "") + "#" + anchor;
}

export function routePath(route: Route, prefs: Preferences = {}) {
  const search = new URLSearchParams(Object.entries(prefs).filter(([,value]) => value));
  const slug = route.slug === "bengaluru-to-delhi" ? "bangalore-to-delhi" : route.slug;
  return "/flights-routes/" + encodeURIComponent(slug) + (search.size ? "?" + search : "");
}

export function decodeAirport(value: string) {
  if (/^(?:bangalore|bengaluru)$/i.test(value)) return "BLR";
  // The form posts its display label directly before hydration.
  return value.match(/\(([a-z]{3})\)$/i)?.[1].toUpperCase() ?? value;
}
