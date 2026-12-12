import {
  checkFeasibility,
  demoBuses,
  demoFlights,
  demoHotels,
  demoPackages,
  destinations,
  discoverHotels,
  flattenFlightSegments,
  offers,
  resolveCanonicalDestination,
  resolveDepartureCity,
  topRoutes,
  type FeasibilityResult,
  type HolidayPackage,
  type HotelItem,
} from "@/data/inventory";
import { buildRulePlan, type PlannerState, type TripPlan } from "@/lib/planner/engine";
import { isFlexibleBudget } from "@/lib/planner/budget";

/**
 * Generates the complete inventory grounding block injected into the agent's context.
 * Covers every package (demoPackages), every hotel (discoverHotels + demoHotels),
 * every destination, top flight routes (with flattened segments), buses, and offers.
 */
export function inventoryBlock(): string {
  const pkgLines = demoPackages.map(
    (p) =>
      `- [${p.slug}] "${p.title}" | Dest: ${p.destination} (${p.domestic ? "Domestic" : "International"}) | ${p.durationDays}D/${p.durationNights}N | ₹${p.pricePerPerson.toLocaleString("en-IN")}/person (was ₹${p.originalPricePerPerson.toLocaleString("en-IN")}) | Stay: ${p.hotelIncluded} (${p.hotelStars}-star) | Themes: ${p.themes.join(", ")} | From: ${p.startingFromCity} | Highlights: ${p.highlights.join("; ")} | URL: /holidays/${p.slug}`
  );

  // Merge discoverHotels + demoHotels without duplicates
  const seenHotelIds = new Set<string>();
  const allHotels: HotelItem[] = [];
  for (const h of [...discoverHotels, ...demoHotels]) {
    if (!seenHotelIds.has(h.id)) {
      seenHotelIds.add(h.id);
      allHotels.push(h);
    }
  }

  const hotelLines = allHotels.map(
    (h) =>
      `- [${h.slug}] "${h.name}" | ${h.city} (${h.destination}) | ${h.stars}-star (Rating ${h.rating}/5) | ₹${h.pricePerNight.toLocaleString("en-IN")}/night | Meal Plan: ${h.mealPlan} | Rooms: ${h.roomTypes.join(", ")} | Location: ${h.location}`
  );

  const destLines = destinations.map(
    (d) => `- ${d.name} (${d.domestic ? "India" : "International"}): ${d.label}`
  );

  const flightLines = demoFlights.map((f) => {
    const segs = flattenFlightSegments(f);
    const first = segs[0];
    return `- ${f.from} (${f.fromCode}) to ${f.to} (${f.toCode}): ₹${f.pricePerAdult.toLocaleString("en-IN")}/adult | ${first ? `${first.airline} ${first.flightNumber} (${first.departureTime}-${first.arrivalTime}, ${first.durationMinutes}m)` : "Direct"} | Check-in ${f.baggageCheckInKg}kg`;
  });

  const busLines = demoBuses.map(
    (b) =>
      `- ${b.from} to ${b.to}: ₹${b.pricePerSeat.toLocaleString("en-IN")}/seat | ${b.operator} (${b.busType}, ${b.departureTime}-${b.arrivalTime})`
  );

  const offerLines = offers.map(
    (o) => `- [${o.tab.toUpperCase()}] ${o.badge}: ${o.heading} (${o.subtext})`
  );

  return [
    "=== MAUJITRIP COMPLETE VERIFIED INVENTORY ===",
    "",
    `1. HOLIDAY PACKAGES (${demoPackages.length} total, book at /holidays/[slug]):`,
    ...pkgLines,
    "",
    `2. HOTELS & RESORTS (${allHotels.length} total, book at /hotels):`,
    ...hotelLines,
    "",
    `3. ALL DESTINATIONS (${destinations.length} catalog destinations):`,
    ...destLines,
    "",
    `4. FLIGHT ROUTES (${demoFlights.length} routes, book at /flights):`,
    ...flightLines,
    "",
    `5. VOLVO & SLEEPER BUSES (${demoBuses.length} routes, book at /bus):`,
    ...busLines,
    "",
    "6. ACTIVE OFFERS (code MAUJIFIRST for up to 25% off eligible holidays):",
    ...offerLines,
    "=== END INVENTORY ===",
  ].join("\n");
}

export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "search_packages",
      description:
        "Search MaujiTrip holiday packages by destination, theme (honeymoon, family, adventure, beach, pilgrimage, group-departure), maximum price per person in INR, or domestic/international.",
      parameters: {
        type: "object",
        properties: {
          destination: {
            type: "string",
            description: "Destination or city name (e.g., Goa, Himachal, Kerala, Uttarakhand, Dubai, Thailand, Maldives)",
          },
          theme: {
            type: "string",
            enum: ["honeymoon", "family", "adventure", "beach", "pilgrimage", "group-departure"],
          },
          maxPricePerPersonInr: {
            type: "number",
            description: "Maximum price per person in INR",
          },
          domesticOnly: {
            type: "boolean",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_package_details",
      description:
        "Fetch full day-by-day itinerary, inclusions, exclusions, hotel stay, and exact price for a specific MaujiTrip package by slug or destination.",
      parameters: {
        type: "object",
        properties: {
          slugOrDestination: {
            type: "string",
            description: "Package slug (e.g., sun-kissed-goa-beach-escape) or destination name",
          },
        },
        required: ["slugOrDestination"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_hotels",
      description:
        "Search verified MaujiTrip hotels (discoverHotels + demoHotels) by destination/city or maximum nightly rate in INR.",
      parameters: {
        type: "object",
        properties: {
          destination: {
            type: "string",
            description: "Destination or city name",
          },
          maxPricePerNightInr: {
            type: "number",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_flights",
      description:
        "Search MaujiTrip flight routes between origin and destination cities, flattening nested segment arrays.",
      parameters: {
        type: "object",
        properties: {
          from: {
            type: "string",
            description: "Origin city or airport code (e.g., Delhi, DEL, Mumbai, BOM)",
          },
          to: {
            type: "string",
            description: "Destination city or airport code (e.g., Goa, GOI, Dubai, DXB, Leh, Bangkok)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "check_budget_feasibility",
      description:
        "Check if a total budget in INR is feasible for a given destination, number of days, and number of travellers using checkFeasibility.",
      parameters: {
        type: "object",
        properties: {
          destination: { type: "string" },
          days: { type: "number" },
          pax: { type: "number" },
          totalBudgetInr: { type: "number" },
        },
        required: ["destination", "totalBudgetInr"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "build_trip_plan",
      description:
        "Build a grounded day-by-day trip plan for a destination, duration, traveller count, and total budget in INR. Enforces the server-side BUDGET_INFEASIBLE floor via checkFeasibility.",
      parameters: {
        type: "object",
        properties: {
          destination: { type: "string" },
          days: { type: "number" },
          pax: { type: "number" },
          totalBudgetInr: { type: "number" },
          travelStyle: { type: "string" },
          fromCity: { type: "string" },
        },
        required: ["destination", "totalBudgetInr"],
      },
    },
  },
] as const;

export interface ToolExecutionOutput {
  toolName: string;
  result: Record<string, unknown>;
  plan?: TripPlan | null;
  feasibility?: FeasibilityResult | null;
  matchedPackages?: HolidayPackage[];
  matchedHotels?: HotelItem[];
}

export function executeTool(
  name: string,
  rawArgs: Record<string, unknown> = {}
): ToolExecutionOutput {
  switch (name) {
    case "search_packages": {
      const destRaw = typeof rawArgs.destination === "string" ? rawArgs.destination : "";
      const canonical = resolveCanonicalDestination(destRaw);
      const theme = typeof rawArgs.theme === "string" ? rawArgs.theme.toLowerCase() : "";
      const maxPrice =
        typeof rawArgs.maxPricePerPersonInr === "number" ? rawArgs.maxPricePerPersonInr : null;
      const domesticOnly =
        typeof rawArgs.domesticOnly === "boolean" ? rawArgs.domesticOnly : null;

      let list = [...demoPackages];
      if (canonical) {
        list = list.filter((p) => p.destination.toLowerCase() === canonical.toLowerCase());
      } else if (destRaw.trim()) {
        const q = destRaw.trim().toLowerCase();
        list = list.filter(
          (p) =>
            p.destination.toLowerCase().includes(q) ||
            p.title.toLowerCase().includes(q) ||
            p.region.toLowerCase().includes(q)
        );
      }
      if (theme) {
        list = list.filter((p) => p.themes.some((t) => t === theme));
      }
      if (maxPrice !== null && maxPrice > 0) {
        list = list.filter((p) => p.pricePerPerson <= maxPrice);
      }
      if (domesticOnly !== null) {
        list = list.filter((p) => p.domestic === domesticOnly);
      }

      const fallbackClosest =
        list.length === 0
          ? [...demoPackages].sort((a, b) => a.pricePerPerson - b.pricePerPerson).slice(0, 4)
          : [];

      return {
        toolName: name,
        matchedPackages: list.length > 0 ? list : fallbackClosest,
        result: {
          count: list.length,
          packages: (list.length > 0 ? list : fallbackClosest).map((p) => ({
            slug: p.slug,
            title: p.title,
            destination: p.destination,
            duration: `${p.durationDays}D/${p.durationNights}N`,
            pricePerPersonInr: p.pricePerPerson,
            hotelIncluded: p.hotelIncluded,
            themes: p.themes,
            inclusions: p.inclusions,
            highlights: p.highlights,
            url: `/holidays/${p.slug}`,
          })),
          note:
            list.length === 0
              ? "No exact match for all filters; showing closest verified MaujiTrip packages."
              : "Exact matches from MaujiTrip catalog.",
        },
      };
    }

    case "get_package_details": {
      const q = String(rawArgs.slugOrDestination || "").trim().toLowerCase();
      const canonical = resolveCanonicalDestination(q);
      const pkg =
        demoPackages.find((p) => p.slug.toLowerCase() === q || p.id.toLowerCase() === q) ||
        (canonical
          ? demoPackages.find((p) => p.destination.toLowerCase() === canonical.toLowerCase())
          : undefined) ||
        demoPackages.find(
          (p) =>
            p.title.toLowerCase().includes(q) || p.destination.toLowerCase().includes(q)
        );

      if (!pkg) {
        return {
          toolName: name,
          result: {
            found: false,
            availableDestinations: demoPackages.map((p) => ({
              destination: p.destination,
              title: p.title,
              pricePerPersonInr: p.pricePerPerson,
              slug: p.slug,
            })),
          },
        };
      }

      return {
        toolName: name,
        matchedPackages: [pkg],
        result: {
          found: true,
          package: {
            slug: pkg.slug,
            title: pkg.title,
            destination: pkg.destination,
            durationDays: pkg.durationDays,
            durationNights: pkg.durationNights,
            pricePerPersonInr: pkg.pricePerPerson,
            originalPricePerPersonInr: pkg.originalPricePerPerson,
            startingFromCity: pkg.startingFromCity,
            hotelIncluded: pkg.hotelIncluded,
            hotelStars: pkg.hotelStars,
            inclusions: pkg.inclusions,
            exclusions: pkg.exclusions,
            highlights: pkg.highlights,
            bestSeason: pkg.bestSeason,
            itinerary: pkg.itinerary,
            url: `/holidays/${pkg.slug}`,
          },
        },
      };
    }

    case "search_hotels": {
      const destRaw = typeof rawArgs.destination === "string" ? rawArgs.destination : "";
      const canonical = resolveCanonicalDestination(destRaw);
      const maxRate =
        typeof rawArgs.maxPricePerNightInr === "number" ? rawArgs.maxPricePerNightInr : null;

      let hotels = [...demoHotels];
      if (canonical) {
        hotels = hotels.filter(
          (h) =>
            h.destination.toLowerCase() === canonical.toLowerCase() ||
            h.city.toLowerCase().includes(canonical.toLowerCase())
        );
      } else if (destRaw.trim()) {
        const q = destRaw.trim().toLowerCase();
        hotels = hotels.filter(
          (h) =>
            h.name.toLowerCase().includes(q) ||
            h.city.toLowerCase().includes(q) ||
            h.destination.toLowerCase().includes(q)
        );
      }
      if (maxRate !== null && maxRate > 0) {
        hotels = hotels.filter((h) => h.pricePerNight <= maxRate);
      }

      const list = hotels.length > 0 ? hotels : discoverHotels;
      return {
        toolName: name,
        matchedHotels: list,
        result: {
          count: hotels.length,
          hotels: list.map((h) => ({
            slug: h.slug,
            name: h.name,
            city: h.city,
            destination: h.destination,
            stars: h.stars,
            rating: h.rating,
            pricePerNightInr: h.pricePerNight,
            mealPlan: h.mealPlan,
            roomTypes: h.roomTypes,
            amenities: h.amenities,
            location: h.location,
          })),
        },
      };
    }

    case "search_flights": {
      const fromQ = typeof rawArgs.from === "string" ? rawArgs.from.trim().toLowerCase() : "";
      const toQ = typeof rawArgs.to === "string" ? rawArgs.to.trim().toLowerCase() : "";
      const canonicalTo = resolveCanonicalDestination(toQ);

      let flights = [...demoFlights];
      if (fromQ) {
        flights = flights.filter(
          (f) =>
            f.from.toLowerCase().includes(fromQ) || f.fromCode.toLowerCase() === fromQ
        );
      }
      if (toQ) {
        flights = flights.filter(
          (f) =>
            f.to.toLowerCase().includes(toQ) ||
            f.toCode.toLowerCase() === toQ ||
            (canonicalTo && f.to.toLowerCase().includes(canonicalTo.toLowerCase()))
        );
      }

      const selected = flights.length > 0 ? flights : demoFlights.slice(0, 6);
      return {
        toolName: name,
        result: {
          count: flights.length,
          flights: selected.map((f) => ({
            id: f.id,
            from: `${f.from} (${f.fromCode})`,
            to: `${f.to} (${f.toCode})`,
            pricePerAdultInr: f.pricePerAdult,
            refundable: f.refundable,
            baggageCheckInKg: f.baggageCheckInKg,
            // Known quirk: always .flat() nested flight segment arrays
            segments: flattenFlightSegments(f),
          })),
          topRoutes: topRoutes.slice(0, 6),
        },
      };
    }

    case "check_budget_feasibility": {
      const destination = String(rawArgs.destination || "Goa");
      const days = typeof rawArgs.days === "number" ? rawArgs.days : 4;
      const pax = typeof rawArgs.pax === "number" ? rawArgs.pax : 2;
      const totalBudgetInr =
        typeof rawArgs.totalBudgetInr === "number" ? rawArgs.totalBudgetInr : 0;

      const feasibility = checkFeasibility({
        destination,
        days,
        pax,
        totalBudgetInr,
      });

      return {
        toolName: name,
        feasibility,
        matchedPackages: feasibility.matchingPackages,
        matchedHotels: feasibility.matchingHotels,
        result: {
          status: feasibility.code,
          feasible: feasibility.feasible,
          destination: feasibility.destination,
          days: feasibility.days,
          pax: feasibility.pax,
          budgetInr: feasibility.budgetInr,
          minRequiredInr: feasibility.minRequiredInr,
          perPersonMinInr: feasibility.perPersonMinInr,
          shortfallInr: feasibility.shortfallInr,
          reason: feasibility.reason,
          alternatives: feasibility.alternatives,
        },
      };
    }

    case "build_trip_plan": {
      const destination = String(rawArgs.destination || "Goa");
      const days = typeof rawArgs.days === "number" ? rawArgs.days : 4;
      const pax = typeof rawArgs.pax === "number" ? rawArgs.pax : 2;
      const totalBudgetInr =
        typeof rawArgs.totalBudgetInr === "number" ? rawArgs.totalBudgetInr : 50000;
      const travelStyle =
        typeof rawArgs.travelStyle === "string" ? rawArgs.travelStyle : undefined;
      const fromCity = typeof rawArgs.fromCity === "string" ? rawArgs.fromCity : "Delhi";

      const { plan, feasibility } = buildRulePlan({
        destination,
        days,
        pax,
        travelStyle,
        budgetInr: totalBudgetInr,
        fromCity,
      });

      if (!feasibility.feasible) {
        return {
          toolName: name,
          plan: null,
          feasibility,
          matchedPackages: feasibility.matchingPackages,
          matchedHotels: feasibility.matchingHotels,
          result: {
            status: "BUDGET_INFEASIBLE",
            feasible: false,
            destination: feasibility.destination,
            days: feasibility.days,
            pax: feasibility.pax,
            budgetInr: feasibility.budgetInr,
            minRequiredInr: feasibility.minRequiredInr,
            perPersonMinInr: feasibility.perPersonMinInr,
            shortfallInr: feasibility.shortfallInr,
            reason: feasibility.reason,
            alternatives: feasibility.alternatives,
          },
        };
      }

      return {
        toolName: name,
        plan,
        feasibility,
        matchedPackages: feasibility.matchingPackages,
        matchedHotels: feasibility.matchingHotels,
        result: {
          status: "OK",
          feasible: true,
          plan,
          feasibility: {
            minRequiredInr: feasibility.minRequiredInr,
            perPersonMinInr: feasibility.perPersonMinInr,
            reason: feasibility.reason,
          },
        },
      };
    }

    default:
      return {
        toolName: name,
        result: { error: `Unknown tool: ${name}` },
      };
  }
}

/**
 * Extracts explicit destination, days, traveller count, and INR budget mentions
 * from free-text/Hinglish messages so server-side tools (especially build_trip_plan
 * and its BUDGET_INFEASIBLE gate) always run and ground the response even when
 * the upstream free LLM does not emit structured tool_calls.
 */
// Only a named departure clause (or a bare city answering our prompt) overrides
// the stored origin. Remove that clause before matching the destination, since
// e.g. Mumbai is also a destination alias for Maharashtra.
function parseDeparture(text: string, state?: PlannerState | null) {
  let destinationText=text;
  const named:string[]=[];
  let unclear=false;
  for (const marker of text.matchAll(/\bfrom\s+/gi)) {
    const start=marker.index+marker[0].length;
    const tail=text.slice(start);
    if (/^(?:\d|₹|rs\b|inr\b|today\b|tomorrow\b|next\b|the\b|this\b|my\b|jan(?:uary)?\b|feb(?:ruary)?\b|mar(?:ch)?\b|apr(?:il)?\b|may\b|june?\b|july?\b|aug(?:ust)?\b|sept?(?:ember)?\b|oct(?:ober)?\b|nov(?:ember)?\b|dec(?:ember)?\b)/i.test(tail)) continue;
    const phrase=tail.split(/(?:\s+(?:to|for|with|under|budget|on|departing|in|during|next|within|by|at|(?:and\s+)?(?:no\s+(?:limit|cap|budget|fixed|spending)|(?:flexible|unlimited|open)\s+budget)|and\s+(?:want|would|need|stay|visit|spend))\b|[₹,;.!?\n→])/i,1)[0].trim();
    if (!phrase) continue;
    destinationText=destinationText.replace(marker[0]+phrase,' ');
    const origin=resolveDepartureCity(phrase);
    if (origin) named.push(origin); else unclear=true;
  }
  // Also support the ordinary "BOM to Goa" form. Only accept the left side if
  // the entire city name resolves; don't mistake "a trip to Goa" for an origin.
  if (!named.length && !unclear) {
    const pair=/^(?:i want (?:to travel |to go )?|trip |flight |travel |fly |plan )?([a-z][a-z /-]{0,40}?)\s*(?:→|\bto\b)\s+/i.exec(text);
    if (pair) {
      const origin=resolveDepartureCity(pair[1]);
      if (origin) {named.push(origin);destinationText=text.slice(pair[0].length);}
      else if (/\bor\b|\band\b|\//i.test(pair[1])) {unclear=true;destinationText=text.slice(pair[0].length);}
    }
  }
  if (state?.awaitingOrigin && !named.length && !unclear) {
    const exact=resolveDepartureCity(text);
    if (exact) {named.push(exact); destinationText="";} else unclear=true;
  }
  return {
    destinationText,
    fromCity:named[0] || state?.fromCity || "Delhi",
    ask:unclear || new Set(named).size>1,
  };
}

export function extractParametersFromTurn(
  userMessage: string,
  state?: PlannerState | null
): {
  destination: string | null;
  days: number | null;
  pax: number | null;
  budgetInr: number | null;
  budgetFlexible: boolean;
  theme: string | null;
  fromCity: string;
  askOrigin: boolean;
  invalid?: string;
} {
  const text = (userMessage || "").trim();
  const lower = text.toLowerCase();

  const route = parseDeparture(text, state);
  const found = resolveCanonicalDestination(route.destinationText);
  const destination = typeof found === "string" ? found : state?.destination || null;
  let invalid: string | undefined;

  // Days extraction: "5 days", "5 din", "4d", "3 nights"
  let days: number | null = state?.days || null;
  const daysMatch = /\b(\d+)[\s-]*(days?|din|d|nights?|raat|n)\b/i.exec(text);
  if (daysMatch) {
    const parsed = Number(daysMatch[1]) + (/^(?:n|raat)/i.test(daysMatch[2]) ? 1 : 0);
    if (parsed >= 2 && parsed <= 21) days = parsed;
    else invalid = "Choose a trip of 2 to 21 days (1 to 20 nights).";
  } else if (/\bweekend\b/i.test(text)) {
    days = 3;
  }

  // "For 3" means travellers; "for 3 days" and "for 30,000" do not.
  let pax: number | null = state?.pax || null;
  const paxMatch =
    /\b(\d+)\s*(?:people|persons?|pax|adults?|travellers?|travelers?|log|friends|members)\b/i.exec(text) ||
    /\b(?:for|we are|family of|group of|party of|hum)\s+(\d{1,2})\b(?![,.]\d|[\s-]*(?:days?|din|d|nights?|raat|n|rupees|rs|inr|k|lakhs?|thousand|weeks?|rooms?)\b)/i.exec(text);
  if (paxMatch) {
    const p = Number(paxMatch[1]);
    if (p >= 1 && p <= 20) pax = p;
    else invalid = "How many travellers are going? Choose between 1 and 20.";
  } else if (/\b(?:honeymoon|couple|wife|husband|partner)\b/i.test(lower)) {
    pax = 2;
  } else if (/\bsolo\b|\bakela\b|\bakele\b/i.test(lower)) {
    pax = 1;
  } else if (/\bfamily\b|\bparivar\b|\bparents\b/i.test(lower) && !pax) {
    pax = 3;
  }

  // Budget extraction: "under 5000", "₹15,000", "budget 20k", "50 hazar", "1.5 lakh", "3000 rupees", "mein 4000"
  let budgetInr: number | null = null;
  const cleanedForBudget = text.replace(/,/g, "");
  const budgetPatterns = [
    /(?:₹|\brs\.?|\binr)\s*(\d+(?:\.\d+)?)(?:\s*(k|thousand|hazar|hazaar|lakhs?|l)\b)?/i,
    /\b(\d+(?:\.\d+)?)\s*(k|thousand|hazar|hazaar|lakhs?|l)\b/i,
    /\b(?:budget|under|within|max|sirf|only|around|mein|me|limit|cap(?: it)?|up to)\s+(?:is\s+|of\s+|to\s+|at\s+|around\s+|rs\.?\s*|₹\s*)?(?:now\s+)?(\d{3,})\b/i,
    /\b(\d{3,})\s*(?:rupees|rs|inr|budget|mein|me|tak|only|total|per\s+(?:person|head)|pp|each|prati\s+vyakti)\b/i,
  ];

  for (const pat of budgetPatterns) {
    const m = pat.exec(cleanedForBudget);
    if (m) {
      const val = Number(m[1]);
      const unit = (m[2] || "").toLowerCase();
      if (!Number.isFinite(val) || val <= 0) {
        invalid = "Enter a positive budget in rupees.";
        break;
      }
      const multiplier = ["k", "thousand", "hazar", "hazaar"].includes(unit) ? 1000
        : ["lakh", "lakhs", "l"].includes(unit) ? 100000 : 1;
      budgetInr = Math.round(val * multiplier);
      break;
    }
  }

  // Check if budget was specified as "per person"
  const isPerPersonBudget = /\b(?:per\s+person|pp|prati\s+vyakti|each|per\s+head)\b/i.test(text);
  if (budgetInr !== null && isPerPersonBudget && (pax || 2) > 1) {
    budgetInr = budgetInr * (pax || 2);
  }

  if (budgetInr !== null && (!Number.isSafeInteger(budgetInr) || budgetInr < 1 || budgetInr > 100000000)) {
    invalid = "Enter a total budget between ₹1 and ₹10,00,00,000.";
  }

  // Preserve the answer on edits and follow-ups. A new explicit cap wins
  // over vague flexibility; removing a cap must clear the old amount.
  const budgetFlexible = budgetInr === null && (
    state?.budgetFlexible === true || isFlexibleBudget(text, state?.currentSlot === "budgetInr")
  );

  let theme: string | null = null;
  if (/\b(?:honeymoon|romantic|couple|anniversary)\b/i.test(lower)) theme = "honeymoon";
  else if (/\b(?:adventure|trek|rafting|paragliding|camping|snow|bike)\b/i.test(lower)) theme = "adventure";
  else if (/\b(?:beach|sea|island|water\s*villa|shack)\b/i.test(lower)) theme = "beach";
  else if (/\b(?:pilgrimage|temple|mandir|darshan|spiritual|aarti|ghat|yatra)\b/i.test(lower))
    theme = "pilgrimage";
  else if (/\b(?:group\s+departure|fixed\s+departure)\b/i.test(lower)) theme = "group-departure";
  else if (/\b(?:family|kids|parents|children)\b/i.test(lower)) theme = "family";

  return {
    destination,
    days,
    pax,
    budgetInr: budgetFlexible ? null : budgetInr ?? state?.budgetInr ?? null,
    budgetFlexible,
    theme,
    fromCity: route.fromCity,
    askOrigin: route.ask,
    invalid,
  };
}

/**
 * Automatically executes relevant inventory and feasibility tools for the current turn
 * so every agent response has verified tool output and server-side BUDGET_INFEASIBLE enforcement.
 */
export function autoGroundTurn(
  userMessage: string,
  plannerState?: PlannerState | null
): {
  summaryText: string;
  plan: TripPlan | null;
  feasibility: FeasibilityResult | null;
  matchedPackages: HolidayPackage[];
  matchedHotels: HotelItem[];
  updatedState: PlannerState | null;
  clarification?: string;
} {
  const extracted = extractParametersFromTurn(userMessage, plannerState);
  if (extracted.invalid) {
    return {
      clarification: extracted.invalid, summaryText: "", plan: null, feasibility: null,
      matchedPackages: [], matchedHotels: [], updatedState: plannerState || null,
    };
  }
  if (extracted.askOrigin) {
    return {
      clarification: "Which single city will you leave from? Reply with one departure city, for example Chennai or Delhi. I haven't estimated the trip yet.",
      summaryText: "", plan: null, feasibility: null, matchedPackages: [], matchedHotels: [],
      updatedState: plannerState ? {...plannerState, phase: "guiding", awaitingOrigin: true,
        destination: extracted.destination, days: extracted.days, pax: extracted.pax, budgetInr: extracted.budgetInr,
        budgetFlexible: extracted.budgetFlexible, plan: null, feasibility: null} : null,
    };
  }
  const summaries: string[] = [];
  // Never carry an old quote into an unpriced or partial request.
  let plan: TripPlan | null = null;
  let feasibility: FeasibilityResult | null = null;
  let matchedPackages: HolidayPackage[] = [];
  let matchedHotels: HotelItem[] = [];

  const travelStyle = extracted.pax && extracted.pax !== plannerState?.pax
    ? (extracted.pax === 1 ? "Solo" : extracted.pax === 2 ? "Couple" : "Family")
    : plannerState?.travelStyle || null;
  const style = /\bfriends\b/i.test(userMessage) ? "Friends"
    : /\bgroup of|\(group\)/i.test(userMessage) ? "Group"
    : /\bfamily\b/i.test(userMessage) ? "Family" : travelStyle;
  if (extracted.destination && extracted.days && extracted.pax && extracted.budgetInr !== null) {
    const out = executeTool("build_trip_plan", {
      destination: extracted.destination,
      days: extracted.days,
      pax: extracted.pax,
      totalBudgetInr: extracted.budgetInr,
      travelStyle: style || undefined,
      fromCity: extracted.fromCity,
    });
    plan = out.plan ?? null;
    feasibility = out.feasibility ?? null;
    matchedPackages = out.matchedPackages || [];
    matchedHotels = out.matchedHotels || [];
    summaries.push(`TOOL build_trip_plan RESULT:\n${JSON.stringify(out.result, null, 2)}`);
  } else if (extracted.destination) {
    const pkgOut = executeTool("search_packages", {
      destination: extracted.destination,
      theme: extracted.theme || undefined,
    });
    const htlOut = executeTool("search_hotels", {
      destination: extracted.destination,
    });
    matchedPackages = pkgOut.matchedPackages || [];
    matchedHotels = htlOut.matchedHotels || [];
    summaries.push(`TOOL search_packages RESULT:\n${JSON.stringify(pkgOut.result, null, 2)}`);
    summaries.push(`TOOL search_hotels RESULT:\n${JSON.stringify(htlOut.result, null, 2)}`);
  } else if (extracted.theme || extracted.budgetInr !== null) {
    const maxPp =
      extracted.budgetInr !== null
        ? Math.round(extracted.budgetInr / Math.max(1, extracted.pax || 2))
        : undefined;
    const pkgOut = executeTool("search_packages", {
      theme: extracted.theme || undefined,
      maxPricePerPersonInr: maxPp,
    });
    matchedPackages = pkgOut.matchedPackages || [];
    summaries.push(`TOOL search_packages RESULT:\n${JSON.stringify(pkgOut.result, null, 2)}`);
  }

  const updatedState: PlannerState | null = plannerState
    ? {
        ...plannerState,
        phase: "guiding",
        destination: extracted.destination || plannerState.destination,
        fromCity: extracted.fromCity,
        awaitingOrigin: false,
        days: extracted.days ?? feasibility?.days ?? null,
        pax: extracted.pax ?? feasibility?.pax ?? null,
        travelStyle: style,
        budgetInr: extracted.budgetInr,
        budgetFlexible: extracted.budgetFlexible,
        plan,
        feasibility,
      }
    : null;

  return {
    summaryText: summaries.join("\n\n"),
    plan,
    feasibility,
    matchedPackages,
    matchedHotels,
    updatedState,
  };
}
