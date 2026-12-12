import { demoPackages } from "@/data/inventory";

interface OpenTrip {
  destination: string;
  days: number;
  pax: number;
  travelStyle?: string | null;
  outlineOnly?: boolean;
}

// Optional outings, not package days. Each row is one part of a route.
// Use its first idea for a shorter visit, then add days in the same area
// before moving on. In particular, don't split Nusa Penida into separate
// boat trips just because its stops appear as separate catalogue highlights.
const baliOutings = [
  ["Visit the Tegalalang rice terraces early, then head back to Ubud.",
    "Walk along Monkey Forest Road and try a café in Ubud.",
    "Leave time for a cooking class or a quiet afternoon in Ubud."],
  ["Head to Kintamani for the Mount Batur and lake views.",
    "Visit Tirta Empul and leave the afternoon open.",
    "Pick a coffee tasting or a slow morning near your stay."],
  ["Move to Sanur and spend the evening by the water.",
    "If boats are running, visit Nusa Penida for Kelingking viewpoint and Broken Beach. Check the return boat first.",
    "Leave a spare day in Sanur in case the crossing moves."],
  ["Make Seminyak your coastal base and catch the sunset.",
    "Take a beach day in Kuta, with dinner back in Seminyak."],
  ["Visit Uluwatu Temple in the late afternoon.",
    "Spend the morning at Tanjung Benoa and keep the evening free."],
  ["Visit Tanah Lot, then leave time to pack."],
];

function outingGroups(destination: string): string[][] {
  if (destination === "Bali") return baliOutings;
  const sample = demoPackages.find(pkg => pkg.destination === destination);
  if (!sample) return [];
  // Draw only optional sightseeing ideas from the local catalogue. Logistics,
  // immigration claims, inclusions and prices belong to the original offer.
  return sample.itinerary.map(day => day.highlights
    .filter(name => !/\b(?:transfer|drop|airport|check-in|stay|visa|welcome|on board)\b/i.test(name))
    .map(name => name + ".")
  ).filter(group => group.length);
}

// A missing paid activity listing doesn't mean there's nothing to do.
// Offer a few independent ideas, without implying availability or inclusions.
export function listOpenOutings(destination: string): string[] {
  if (destination === "Bali") return [baliOutings[0][0], baliOutings[1][0], baliOutings[2][1]];
  const groups = outingGroups(destination);
  const firsts = groups.map(group => group[0]);
  return [...new Set([...firsts, ...groups.flat()])].slice(0, 3);
}

const spareDays = [
  "Take a slow morning and find a lunch spot near your stay.",
  "Keep a weather buffer for an outing you had to move.",
  "Explore a local market and leave the afternoon free.",
  "Take an easy day close to your stay before the next outing.",
  "Try a local dish and spend the afternoon on a photo walk.",
  "Go back to a favourite stop without rushing on to the next one.",
  "Ask your host about a short guided walk nearby.",
  "Pick a breakfast spot within walking distance and leave room for a late start.",
  "Keep the day clear for a longer excursion you decide on after arrival.",
  "Spend a quiet afternoon reading or sketching at your base.",
  "Check for a local music or dance performance before planning the evening.",
  "Leave time for laundry and any onward travel arrangements.",
  "Look for a cooking workshop or try a regional speciality for dinner.",
  "Take a camera out early and save the afternoon for a rest.",
  "Choose a scenic spot nearby for a picnic if the weather allows.",
  "Look for a local craft workshop or a small exhibition.",
  "Keep this day free for any stop you missed earlier.",
  "Choose a favourite meal from the trip to try again.",
  "Take a final sunset walk near your stay.",
];

// This is intentionally not a priced TripPlan. An absent ceiling isn't zero,
// a large sentinel amount, or permission to extrapolate a short package.
export function buildOpenItinerary({ destination, days, pax, travelStyle, outlineOnly }: OpenTrip): string {
  const groups = outingGroups(destination);
  const middle = days - 2;
  const selected: string[][] = groups.map(() => []);
  let used = 0;
  for (let i = 0; used < middle && groups.some(group => i < group.length); i++) {
    for (const [index, group] of groups.entries()) {
      if (used === middle) break;
      if (group[i]) {
        selected[index].push(group[i]);
        used++;
      }
    }
  }
  const outings = selected.flat();
  // Spread unallocated days between outings rather than silently shortening
  // the stay or showing identical "independent day" filler for every date.
  const slots: string[] = [];
  outings.forEach((outing, i) => {
    slots[Math.floor(i * middle / outings.length)] = outing;
  });
  let rest = 0;
  const schedule = [destination === "Bali"
    ? "Arrive in Bali and settle into Ubud. Keep the evening easy."
    : `Arrive in ${destination} and get settled. Leave the evening open.`];
  for (let i = 0; i < middle; i++) {
    schedule.push(slots[i] ?? spareDays[rest++]);
  }
  schedule.push("Check out and allow plenty of time for the journey home.");
  const group = pax === 1 ? "1 traveller" : `${pax} travellers${travelStyle === "Friends" ? " (friends)" : ""}`;
  return [
    `**${days} days in ${destination} for ${group}**`,
    outlineOnly
      ? "This is an unpriced outline, not a package quote or a reservation."
      : "No budget cap applied. This is a suggested itinerary, not a package quote or a reservation.",
    schedule.map((item, i) => `- **Day ${i + 1}:** ${item}`).join("\n"),
  ].join("\n\n");
}
