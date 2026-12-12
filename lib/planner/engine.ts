import {
  checkFeasibility,
  demoTransportEstimate,
  resolveCanonicalDestination,
  type FeasibilityResult,
  type DayPlanItem,
} from "@/data/inventory";
import { isFlexibleBudget } from "./budget";
import { buildOpenItinerary } from "./open-itinerary";

export type PlannerPhase = "interview" | "guiding";

export type InterviewSlot = "destination" | "days" | "pax" | "budgetInr" | "done";

export interface TripPlan {
  id: string;
  title: string;
  destination: string;
  domestic: boolean;
  fromCity?: string;
  days: number;
  nights: number;
  pax: number;
  travelStyle: string;
  budgetInr: number;
  estimatedTotalInr: number;
  perPersonInr: number;
  packageSlug: string | null;
  packageTitle: string | null;
  hotelName: string;
  hotelSlug: string | null;
  hotelPricePerNight: number;
  transportSummary: string;
  inclusions: string[];
  daysList: DayPlanItem[];
  enrichedByAi: boolean;
}

export interface PlannerState {
  awaitingOrigin?: boolean;
  phase: PlannerPhase;
  currentSlot: InterviewSlot;
  destination: string | null;
  days: number | null;
  pax: number | null;
  travelStyle: string | null;
  budgetInr: number | null;
  // Missing/false with a null amount means unanswered. True means the
  // traveller explicitly wants an unpriced itinerary, not a quote.
  budgetFlexible?: boolean;
  fromCity: string;
  plan: TripPlan | null;
  feasibility: FeasibilityResult | null;
}

export interface PlannerStepResult {
  state: PlannerState;
  handoffToAgent: boolean;
  reply?: string;
  chips?: string[];
  plan?: TripPlan | null;
  feasibility?: FeasibilityResult | null;
}

export const INTERVIEW_CHIPS: Record<Exclude<InterviewSlot, "done">, string[]> = {
  destination: [
    "Goa",
    "Himachal",
    "Kerala",
    "Uttarakhand",
    "Leh Ladakh",
    "Varanasi",
    "Ayodhya",
    "Thailand",
    "Dubai",
    "Singapore",
    "Maldives",
    "Bali",
    "Vietnam",
    "Almaty",
  ],
  days: ["3 Days", "4 Days", "5 Days", "6 Days", "7 Days"],
  pax: [
    "1 Adult (Solo)",
    "2 Adults (Couple)",
    "3 Adults (Friends)",
    "4 Adults (Family)",
    "6 Adults (Group)",
  ],
  budgetInr: [
    "No budget cap",
    "₹20,000",
    "₹35,000",
    "₹50,000",
    "₹80,000",
    "₹1,20,000",
    "₹2,50,000",
  ],
};

export function initialPlannerState(): PlannerState {
  return {
    phase: "interview",
    currentSlot: "destination",
    destination: null,
    days: null,
    pax: null,
    travelStyle: null,
    budgetInr: null,
    budgetFlexible: false,
    fromCity: "Delhi",
    plan: null,
    feasibility: null,
  };
}

const EXACT_DESTINATIONS = new Set([
  "goa",
  "himachal",
  "uttarakhand",
  "leh ladakh",
  "ladakh",
  "varanasi",
  "ayodhya",
  "odisha",
  "gujarat",
  "north east",
  "kerala",
  "ooty",
  "maharashtra",
  "thailand",
  "singapore",
  "malaysia",
  "maldives",
  "dubai",
  "vietnam",
  "bali",
  "turkey",
  "almaty",
  "japan",
  "europe",
]);

function parseExactDestination(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 28) return null;
  const lower = trimmed.toLowerCase();
  if (!EXACT_DESTINATIONS.has(lower)) return null;
  return resolveCanonicalDestination(trimmed);
}

function parseExactDays(input: string): number | null {
  const trimmed = input.trim().toLowerCase();
  const match = /^(\d{1,2})(?:\s*(days?|d|nights?|n))?$/.exec(trimmed);
  if (!match) return null;
  const n = Number(match[1]) + (/^n/.test(match[2] || "") ? 1 : 0);
  if (!Number.isInteger(n) || n < 2 || n > 21) return null;
  return n;
}

function parseExactPax(input: string): { pax: number; style: string } | null {
  const trimmed = input.trim();
  const chipMatch = /^(\d{1,2})\s*adults?\s*(?:\(([^)]+)\))?$/i.exec(trimmed);
  if (chipMatch) {
    const pax = Number(chipMatch[1]);
    if (pax >= 1 && pax <= 20) {
      return { pax, style: chipMatch[2]?.trim() || (pax === 1 ? "Solo" : pax === 2 ? "Couple" : "Family") };
    }
  }
  const numMatch = /^(\d{1,2})(?:\s*(?:people|persons?|pax|travellers?|travelers?))?$/i.exec(trimmed);
  if (numMatch) {
    const pax = Number(numMatch[1]);
    if (pax >= 1 && pax <= 20) {
      return { pax, style: pax === 1 ? "Solo" : pax === 2 ? "Couple" : "Family" };
    }
  }
  return null;
}

function parseExactBudget(input: string): number | null {
  const trimmed = input.trim().toLowerCase().replace(/,/g, "");
  const match = /^(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|lakhs|l)?$/i.exec(trimmed);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base) || base <= 0) return null;
  const unit = match[2]?.toLowerCase();
  if (unit === "k") return Math.round(base * 1000);
  if (unit === "lakh" || unit === "lakhs" || unit === "l") return Math.round(base * 100000);
  return Math.round(base);
}

export function buildRulePlan(params: {
  destination: string;
  days: number;
  pax: number;
  travelStyle?: string | null;
  budgetInr: number;
  fromCity?: string;
}): { plan: TripPlan | null; feasibility: FeasibilityResult } {
  const canonical = resolveCanonicalDestination(params.destination) || params.destination;
  const feasibility = checkFeasibility({
    destination: canonical,
    days: params.days,
    pax: params.pax,
    totalBudgetInr: params.budgetInr,
    fromCity: params.fromCity || "Delhi",
  });

  if (!feasibility.feasible) {
    return { plan: null, feasibility };
  }

  const pkg = feasibility.matchingPackages[0];
  const hotel = feasibility.matchingHotels.find(h => pkg && pkg.hotelIncluded.toLowerCase().includes(h.name.toLowerCase())) || feasibility.matchingHotels[0];
  const {days, pax} = feasibility;
  const nights = days-1;
  const fromCity = params.fromCity?.trim() || "Delhi";
  const rooms = Math.ceil(pax/2);
  // A fixed 4D/3N package is not a 7D/6N offer. Without an exact match use a
  // lodging-only suggestion; never promise a private transfer or booked tour.
  const baseDays: DayPlanItem[] = pkg ? pkg.itinerary.map(d=>({...d})) :
    Array.from({length:days},(_,i)=>({
      day:i+1,
      title:i===0 ? `Arrival in ${canonical}` : i===days-1 ? `Departure from ${canonical}` : `Independent day ${i+1} in ${canonical}`,
      summary:i===0 ? `Sample stay: ${hotel.name} in ${hotel.city}. Check room availability directly; arrange your own arrival.`
        : i===days-1 ? `Check out of ${hotel.name}. Arrange your return transport; none is reserved.`
        : `Free time in ${hotel.city}. This is not a package day; activities and tickets must be arranged separately.`,
      stayCity:i===days-1 ? "Departure" : hotel.city,
      meals:[], highlights:[]
    }));
  const transportSummary=demoTransportEstimate(fromCity,canonical,feasibility.domestic,pkg).summary;
  const estimatedTotalInr=feasibility.minRequiredInr;
  const plan: TripPlan = {
    id: `plan-${canonical.toLowerCase().replace(/\s+/g, "-")}-${days}d-${pax}p`,
    title: pkg ? pkg.title : `${days}-Day Self-Guided Stay in ${canonical}`,
    destination: canonical,
    domestic: feasibility.domestic,
    fromCity,
    days,
    nights,
    pax,
    travelStyle: params.travelStyle || (params.pax === 2 ? "Couple" : "Family"),
    budgetInr: feasibility.budgetInr,
    estimatedTotalInr,
    perPersonInr: Math.round(estimatedTotalInr / pax),
    packageSlug: pkg ? pkg.slug : null,
    packageTitle: pkg ? pkg.title : null,
    hotelName: pkg ? pkg.hotelIncluded : hotel.name,
    hotelSlug: hotel?.slug ?? null,
    hotelPricePerNight: hotel?.pricePerNight ?? 0,
    transportSummary,
    inclusions: pkg
      ? pkg.inclusions
      : [`Lodging estimate: ${rooms} room(s) at ${hotel.name} for ${nights} nights. Subject to availability; nothing is booked.`],
    daysList: baseDays,
    enrichedByAi: false,
  };

  return { plan, feasibility };
}

/**
 * Rule engine step().
 * Answers ONLY exact parses and exact chip taps during the initial interview.
 * Any free typing, Hinglish, typos, or doubts immediately returns handoffToAgent: true
 * and flips phase to "guiding".
 */
export function step(prevState: PlannerState, rawInput: string): PlannerStepResult {
  const input = (rawInput || "").trim();
  if (!input) {
    return {
      state: prevState,
      handoffToAgent: false,
      reply: "Pick one of the options below or tell me what kind of trip you have in mind.",
      chips:
        prevState.currentSlot !== "done"
          ? INTERVIEW_CHIPS[prevState.currentSlot]
          : INTERVIEW_CHIPS.destination,
    };
  }

  // Once in guiding phase, every message goes straight to the LLM travel agent
  if (prevState.phase === "guiding" || prevState.currentSlot === "done") {
    return {
      state: { ...prevState, phase: "guiding" },
      handoffToAgent: true,
    };
  }

  if (prevState.currentSlot === "destination") {
    const dest = parseExactDestination(input);
    if (!dest) {
      return {
        state: { ...prevState, phase: "guiding" },
        handoffToAgent: true,
      };
    }
    const nextState: PlannerState = {
      ...prevState,
      destination: dest,
      currentSlot: "days",
    };
    return {
      state: nextState,
      handoffToAgent: false,
      reply: `${dest} is a great pick. How many days are you planning for ${dest}?`,
      chips: INTERVIEW_CHIPS.days,
    };
  }

  if (prevState.currentSlot === "days") {
    const days = parseExactDays(input);
    if (!days) {
      return {
        state: { ...prevState, phase: "guiding" },
        handoffToAgent: true,
      };
    }
    const nextState: PlannerState = {
      ...prevState,
      days,
      currentSlot: "pax",
    };
    return {
      state: nextState,
      handoffToAgent: false,
      reply: `Got it, ${days} days in ${prevState.destination}. How many travellers are going?`,
      chips: INTERVIEW_CHIPS.pax,
    };
  }

  if (prevState.currentSlot === "pax") {
    const parsedPax = parseExactPax(input);
    if (!parsedPax) {
      return {
        state: { ...prevState, phase: "guiding" },
        handoffToAgent: true,
      };
    }
    const nextState: PlannerState = {
      ...prevState,
      pax: parsedPax.pax,
      travelStyle: parsedPax.style,
      currentSlot: "budgetInr",
    };
    return {
      state: nextState,
      handoffToAgent: false,
      reply: "Do you have a total budget in INR, or should I plan without a cap?",
      chips: INTERVIEW_CHIPS.budgetInr,
    };
  }

  if (prevState.currentSlot === "budgetInr") {
    const budgetInr = parseExactBudget(input);
    const { destination, days, pax, travelStyle } = prevState;
    if (destination && days && pax && isFlexibleBudget(input, true) && !/[₹\d]/.test(input)) {
      const state: PlannerState = {
        ...prevState, budgetFlexible: true, budgetInr: null,
        phase: "guiding", currentSlot: "done", plan: null, feasibility: null,
      };
      return {
        state, handoffToAgent: false, plan: null, feasibility: null,
        reply: buildOpenItinerary({ destination, days, pax, travelStyle }),
        chips: ["Compare hotels", "What should I pack?"],
      };
    }
    if (!budgetInr || !prevState.destination || !prevState.days || !prevState.pax) {
      return {
        state: { ...prevState, phase: "guiding" },
        handoffToAgent: true,
      };
    }

    const { plan, feasibility } = buildRulePlan({
      destination: prevState.destination,
      days: prevState.days,
      pax: prevState.pax,
      travelStyle: prevState.travelStyle,
      budgetInr,
      fromCity: prevState.fromCity,
    });

    const nextState: PlannerState = {
      ...prevState,
      budgetInr,
      budgetFlexible: false,
      currentSlot: "done",
      phase: "guiding",
      plan,
      feasibility,
    };

    if (!feasibility.feasible || !plan) {
      const options=feasibility.alternatives.slice(0,3);
      return {state:nextState,handoffToAgent:false,feasibility,plan:null,
        reply:feasibility.reason+(options.length ? " Other demo trips within that budget: "+options.map(a=>`${a.destination} (${a.durationDays} days, ₹${a.minTotalForPaxInr.toLocaleString("en-IN")} estimated for the group)`).join("; ")+".": ""),
        chips:feasibility.code==="NO_INVENTORY" ? ["Browse sample destinations"] :
          [`Set budget to ₹${feasibility.minRequiredInr.toLocaleString("en-IN")}`, ...options.map(a=>`Show ${a.destination} for ${a.durationDays} days`)],
      };
    }

    return {
      state: nextState,
      handoffToAgent: false,
      plan,
      feasibility,
      reply: `${feasibility.reason} ${plan.packageTitle ? "Sample package: "+plan.packageTitle : "No matching package for this trip length: this is a self-guided lodging estimate"}. Ask me to compare hotels or change the trip length.`,
      chips: [
        "Compare hotels for this trip",
        `Check flight fares from ${plan.fromCity || "Delhi"}`,
        "What is included in this package?",
        "Make the pace more relaxed",
      ],
    };
  }

  return {
    state: { ...prevState, phase: "guiding" },
    handoffToAgent: true,
  };
}
