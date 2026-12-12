import { resolveCanonicalDestination } from "../../data/inventory";

// A place can be worth visiting without having an estimate in the sample
// inventory. Never pass an advice-only destination into the quote engine.
export interface GuidanceContext {
  ideaDestination?: string;
  // A service draft can be planned locally even when it has no estimator.
  // Never substitute this field for a validated idea or quote destination.
  outlineDestination?: string;
  pendingPlace?: string;
  pendingTopic?: "packing" | "pacing" | "planning";
  perPersonInr?: number;
}

// Ideas can cover Delhi even though the sample estimator cannot quote it.
// Only canonical allowlisted place names ever reach the provider.
export function canonicalIdeasDestination(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 40) return null;
  const city = input === "Delhi" ? "Delhi" : resolveCanonicalDestination(input);
  return typeof city === "string" ? city : null;
}
