import { catalogueDraftPlaces } from "@/app/planner/catalogue-draft-places";
import { canonicalIdeasDestination } from "./idea-destination";

// Keep the handoff allowlist separate from the destinations authorized for
// estimates and live advice. Never restore arbitrary user text as a place.
export function isOutlinePlace(value: unknown): value is string {
  if (typeof value !== "string" || !catalogueDraftPlaces.some(place => place === value)) return false;
  const canonical = canonicalIdeasDestination(value);
  // "Bali, Indonesia" still means Bali. "Abu Dhabi" is NOT Dubai and a
  // Mumbai service link should not silently turn into a Maharashtra package.
  return !canonical || (value !== canonical && !value.startsWith(canonical + ", "));
}

// Service pages prepare "Plan a trip to <place>". A traveller may add party
// size or duration before sending. Resolve the entire place, not a substring.
export function outlinePlaceIn(text: string, current?: string): string | undefined {
  const name = text.toLowerCase().replace(/^(?:plan a trip to|trip to|plan \d+ days? in|visiting|going to|travel to|what should i pack for)\s+/, "")
    .split(/\s+(?:for|with|from|under|\d+)\b|[.!?]$/, 1)[0].trim();
  const place = catalogueDraftPlaces.find(item => item.toLowerCase() === name);
  if (!isOutlinePlace(place)) return undefined;
  // Keep the original estimator's aliases for ordinary typed requests.
  return /^plan a trip to\s+/i.test(text) || current === place || !canonicalIdeasDestination(place)
    ? place : undefined;
}
