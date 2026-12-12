import {
  demoActivities, demoFlights, flattenFlightSegments, resolveCanonicalDestination, resolveDepartureCity,
  type FeasibilityResult, type HolidayPackage, type HotelItem,
} from "@/data/inventory";
import {
  buildRulePlan, initialPlannerState, INTERVIEW_CHIPS, type PlannerState, type TripPlan,
} from "@/lib/planner/engine";
import { buildOpenItinerary, listOpenOutings } from "@/lib/planner/open-itinerary";
import { autoGroundTurn, extractParametersFromTurn } from "./tools";
import { checkHardGuardrails } from "./system";
import { canonicalIdeasDestination, type GuidanceContext } from "./idea-destination";
import { isOutlinePlace, outlinePlaceIn } from "./service-outline";
import type { IdeaTopic } from "./openrouter-free";

type ChatState = PlannerState & GuidanceContext;

type Turn = {
  reply: string;
  plannerState: ChatState;
  plan: TripPlan | null;
  feasibility: FeasibilityResult | null;
  chips: string[];
  ideaDestination?: string;
  ideaTopic?: IdeaTopic;
  blocked?: true;
  sources?: { label: string; href: string }[];
  matchedPackages?: HolidayPackage[];
  matchedHotels?: HotelItem[];
};

const rupees = (v: number) => "₹" + v.toLocaleString("en-IN");
const styles = ["Solo", "Couple", "Family", "Friends", "Group", "Honeymoon", "Adventure"];
const followUps = ["Compare hotels", "Show cheaper options", "What is included in this package?", "Break down the cost"];
const openFollowUps = ["Compare hotels", "What should I pack?", "Things to do"];

function setSlot(state: ChatState) {
  const slot = state.outlineDestination ? (!state.days ? "days" : !state.pax ? "pax" : "done")
    : !state.destination ? "destination" : state.perPersonInr && !state.pax ? "pax" : !state.days ? "days"
    : !state.pax ? "pax" : state.budgetInr == null && !state.budgetFlexible ? "budgetInr" : "done";
  state.currentSlot = slot;
  state.phase = state.ideaDestination || state.awaitingOrigin || slot === "done" ? "guiding" : "interview";
  return state;
}

// Only carry intent across requests. Prices, itineraries, account references and
// phase/slot values in the browser are not authoritative.
export function readTripContext(raw: unknown): ChatState | null {
  const state: ChatState = initialPlannerState();
  if (raw == null) return state;
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  for (const [key, low, high] of [["days", 2, 21], ["pax", 1, 20], ["budgetInr", 1, 100000000]] as const) {
    const value = input[key];
    if (value == null) continue;
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < low || value > high) return null;
    state[key] = value;
  }
  if (input.destination != null) {
    if (typeof input.destination !== "string" || input.destination.length > 70) return null;
    const destination = resolveCanonicalDestination(input.destination);
    if (typeof destination !== "string") return null;
    state.destination = destination;
  }
  if (input.fromCity != null) {
    if (typeof input.fromCity !== "string" || input.fromCity.length > 70) return null;
    const origin = resolveDepartureCity(input.fromCity);
    if (!origin) return null;
    state.fromCity = origin;
  }
  // Delhi is the only non-quotable city eligible for provider guidance.
  if (input.ideaDestination != null) {
    if (input.ideaDestination !== "Delhi" || state.destination) return null;
    state.ideaDestination = "Delhi";
  }
  if (input.pendingPlace != null) {
    if (input.pendingPlace !== "Delhi" || state.ideaDestination) return null;
    state.pendingPlace = "Delhi";
  }
  if (input.pendingTopic != null) {
    if (input.pendingTopic !== "packing" && input.pendingTopic !== "pacing" && input.pendingTopic !== "planning")
      return null;
    state.pendingTopic = input.pendingTopic;
  }
  if (input.perPersonInr != null) {
    if (typeof input.perPersonInr !== "number" || !Number.isSafeInteger(input.perPersonInr)
      || input.perPersonInr < 1 || input.perPersonInr > 100000000 || state.budgetInr || state.pax) return null;
    state.perPersonInr = input.perPersonInr;
  }
  // Old notebooks omit the flag. Never accept an ambiguous state that
  // silently disregards a numeric cap or treats "open" as a price.
  if (input.budgetFlexible !== undefined && typeof input.budgetFlexible !== "boolean") return null;
  if (input.budgetFlexible === true) {
    if (state.budgetInr != null || state.perPersonInr != null) return null;
    state.budgetFlexible = true;
  }
  if (typeof input.travelStyle === "string" && styles.includes(input.travelStyle)) state.travelStyle = input.travelStyle;
  state.awaitingOrigin = input.awaitingOrigin === true;
  if (input.outlineDestination != null) {
    if (!isOutlinePlace(input.outlineDestination) || state.destination || state.ideaDestination ||
        state.pendingPlace || state.pendingTopic || state.awaitingOrigin || state.budgetFlexible ||
        state.budgetInr || state.perPersonInr) return null;
    state.outlineDestination = input.outlineDestination;
  }
  return setSlot(state);
}

function normalizeAnswer(text: string, state: ChatState) {
  if (state.awaitingOrigin) return text;
  if (/^\d{1,2}$/.test(text)) {
    if (state.currentSlot === "days" || state.ideaDestination === "Delhi") return text + " days";
    if (state.currentSlot === "pax") return text + " travellers";
  }
  if (/^\d[\d,]*$/.test(text) && (state.currentSlot === "budgetInr" || text.replace(/,/g, "").length >= 3))
    return "₹" + text;
  return text;
}

function plain(state: ChatState, reply: string, chips: string[] = []): Turn {
  return { reply, plannerState: state, plan: null, feasibility: null, chips };
}

function ideaTopic(text: string): IdeaTopic | undefined {
  if (/\b(?:pay|refund|book|costs?|fare|rates?|prices?|availability|cancel|reserve|budget|insurance|visa)\b|₹/i.test(text))
    return undefined;
  if (/\b(?:pack|packing|luggage|what (?:should I |to )?(?:bring|wear|carry)|things to carry)\b/i.test(text)) return "packing";
  if (/\b(?:ask (?:a |my |the )?(?:tour |travel )?(?:operator|agent)|operator questions|what to confirm|planning tips)\b/i.test(text)) return "planning";
  if (/\b(?:pace|pacing|(?:plan|organise|organize) my days|what (?:should I |to )?see|sightseeing|suggestions|travel tips|trip ideas|explore)\b/i.test(text))
    return "pacing";
}

function advice(state: ChatState, place: string, topic: IdeaTopic): Turn {
  const suggestions = {
    packing: "For " + place + ", pack comfortable walking shoes, a refillable bottle and a light layer. Check the forecast before choosing rain gear or warmer clothes.",
    pacing: "In " + place + ", group nearby sights together. Pick one main stop for the morning and leave room for a slower afternoon and the trip back.",
    planning: "For " + place + ", ask the operator to confirm the pickup point, what the price excludes and the cancellation terms in writing.",
  };
  const chips = ["Plan my days", "What should I pack?", "Questions to ask the operator"];
  return { ...plain({ ...state, pendingTopic: undefined }, suggestions[topic],
    chips.filter(chip => ideaTopic(chip) !== topic)), ideaDestination: place, ideaTopic: topic };
}

function handoff(state: ChatState, reason: string): Turn {
  return { ...plain(state, reason + " You can review an enquiry on the contact page. Nothing has been sent."),
    blocked: true, sources: [{ label: "Draft an enquiry", href: "/contact" }] };
}

// A service destination is neither a package nor an AI routing permission.
// Use only the existing unpriced day structure; never invent local sights,
// rates or a reservation. Only the text of local advice is reusable here.
function outlineTurn(text: string, place: string, state: ChatState,
  details: ReturnType<typeof extractParametersFromTurn>, topic?: IdeaTopic): Turn {
  const { days, pax } = details;
  const next = setSlot({ ...initialPlannerState(), outlineDestination: place, days, pax,
    fromCity: details.fromCity,
    travelStyle: /\bfriends\b/i.test(text) ? "Friends" : pax === state.pax ? state.travelStyle : null });
  const chips = !days ? INTERVIEW_CHIPS.days : !pax ? INTERVIEW_CHIPS.pax :
    ["Show itinerary", "What should I pack?", "Draft an enquiry"];
  if (topic && topic !== "pacing")
    return plain(next, advice(next, place, topic).reply, chips.filter(chip => ideaTopic(chip) !== topic));
  if (/\b(?:price|costs?|estimate|quote|availability|how much|hotels?|fares?)\b/i.test(text) && !details.days)
    return handoff(next, "I can help outline your visit to " + place + ", but I can’t verify fares, stays or availability there.");
  if (!days) return plain(next, "I can sketch an unpriced trip to " + place + ". How many days would you like?", chips);
  if (!pax) return plain(next, "How many travellers are going to " + place + " for " + days + " days?", chips);
  if (state.days === days && state.pax === pax && !/\b(?:itinerary|repeat|plan|days?)\b/i.test(text))
    return plain(next, "Your " + days + "-day " + place + " outline is unpriced. I can adjust the days or group size, but I can’t verify prices or availability.", chips);
  return plain(next, buildOpenItinerary({ destination: place, days, pax, travelStyle: next.travelStyle,
    outlineOnly: true }), chips.slice(1));
}

export function chatTurn(raw: string, state: ChatState): Turn {
  const text = normalizeAnswer(raw.trim(), state);
  const topic = ideaTopic(text);
  // A cited listing need not have a quotable location. Let short follow-ups
  // reach the catalogue reader; that reader alone can authorise a price.
  const followUp = /^(?:how much\b|how many nights\b|what(?:'s|’s| is) (?:included|excluded|the price)|are .+ included\b|what about (?:tax|gst)\b)/i.test(text);
  const needsHelp = /\b(?:human|real person|customer (?:care|support)|speak (?:to|with) (?:an? )?(?:agent|person)|talk to (?:an? )?agent|contact support|draft an enquiry)\b/i.test(text);
  const guard = checkHardGuardrails(text, !!(state.destination || state.ideaDestination || state.outlineDestination || state.pendingPlace || topic || followUp || needsHelp));
  if (guard.blocked) return { ...plain(state, guard.reply!), blocked: true };
  if (/^(?:reset|start over|new (?:trip|chat)|clear trip|browse sample destinations)[.!]?$/i.test(text))
    return plain(initialPlannerState(), "Where would you like to go?", INTERVIEW_CHIPS.destination);
  if (/\b(?:(?:book|reserve|cancel|confirm|refund|reschedule) (?:it|now|this|that|the|my|a|for me)|make (?:a |the )?payment|pay now|issue (?:a |my )?refund)\b/i.test(text))
    return handoff(state, "This demo can estimate a trip, but it can’t book, cancel, take payment or issue refunds. Nothing has changed.");
  if (needsHelp)
    return handoff(state, "I can’t transfer this chat to an agent.");

  // A question about intake is not a missing answer. Explain the current
  // step without advancing or clearing the trip. Larger groups need a quote
  // outside the demo; don't encourage a false headcount to get past intake.
  const asksWhy = /^why\b/i.test(text) && /\b(?:ask(?:ing)?|need|matter(?:s)?)\b/i.test(text);
  if (state.currentSlot === "pax" && asksWhy) {
    return { ...plain(state, "Group size affects rooms, transport and any estimate. The demo supports up to 20 travellers. For a larger group, you can draft an enquiry instead.", INTERVIEW_CHIPS.pax),
      sources: [{ label: "Draft an enquiry", href: "/contact" }] };
  }
  if (state.currentSlot === "budgetInr" && asksWhy)
    return plain(state, "A budget helps me work out what fits, but you don’t need one to get an itinerary. Choose “No budget cap” to continue without a price estimate.", INTERVIEW_CHIPS.budgetInr);

  if (!state.destination && !state.ideaDestination && !state.outlineDestination && /^(?:hello|hi|hey|namaste)[!. ]*$/i.test(text))
    return plain(state, "Hi! Where would you like to go?", INTERVIEW_CHIPS.destination);

  // Roles are tied to this thread. Treat an answer to a pending departure
  // question as an origin, even when the city can also be visited.
  const delhi = /\b(?:new\s+)?delhi(?:\s+ncr)?\b/i.test(text);
  const origin = /\b(?:from (?:new )?delhi|(?:new )?delhi (?:to |as (?:my )?(?:origin|departure))|leaving (?:new )?delhi|(?:new )?delhi\s+se)\b/i.test(text);
  const originAnswer = !!(state.pendingPlace || state.ideaDestination) &&
    /^(?:(?:as |my |the )?(?:origin|departure(?: city)?|starting point)|(?:i['’]m )?leaving from there|from there)[. !]*$/i.test(text);
  const visiting = /^(?:(?:as |my |the )*(?:destination|visiting|visit)|(?:i['’]m )?going there)[. !]*$/i.test(text);
  const namedOutline = !state.awaitingOrigin || /^plan a trip to\b/i.test(text)
    ? outlinePlaceIn(text, state.outlineDestination) : undefined;
  // A new service draft must never inherit the previous quote or party.
  if (namedOutline && namedOutline !== state.outlineDestination) state = initialPlannerState();
  let direct = extractParametersFromTurn(text, { ...state, destination: null, budgetInr: null, budgetFlexible: false });
  const requestedGroup = /\b(\d{1,5})\s+(?:travell?ers?|adults?|people|friends|guests|pax)\b/i.exec(text);
  if (direct.invalid && requestedGroup && Number(requestedGroup[1]) > 20)
    return handoff(state, "I can’t estimate a trip for " + Number(requestedGroup[1]) + " travellers in this demo. Groups over 20 need a custom quote for rooms and transport.");
  if (direct.invalid) return { ...plain(state, direct.invalid), blocked: true };
  // A newly named but unknown target must not reuse the previous quote or
  // disclose the previous destination to an external provider.
  const target = /\b(?:trip to|travel to|visiting|going to|days? in|pack(?:ing)? for|travel tips for|what to see in)\s+([a-z]+(?:[ -][a-z]+)?)/i.exec(text)?.[1];
  const unknown = target && !/^(?:a|an|the|my|our|this|that|it|me|them|winter|spring|summer|autumn|fall|rain|snow|monsoon|tomorrow|next|two|three|four)\b/i.test(target);
  if (namedOutline) return outlineTurn(text, namedOutline, state, direct, topic);
  if (state.outlineDestination) {
    if (!direct.destination && !direct.askOrigin && !unknown && (!delhi || origin))
      return outlineTurn(text, state.outlineDestination, state, direct, topic);
    state = initialPlannerState();
    direct = extractParametersFromTurn(text, state);
  }
  if (!state.awaitingOrigin && !delhi && !direct.destination && !direct.askOrigin
    && (unknown || resolveDepartureCity(text))) {
    const clean = { ...initialPlannerState(), fromCity: state.fromCity };
    return { ...plain(clean, "I don’t have that destination in this demo. I can help with a listed trip or a draft enquiry.", INTERVIEW_CHIPS.destination),
      sources: [{ label: "Draft an enquiry", href: "/contact" }] };
  }
  if (originAnswer || (origin && !direct.destination && !direct.askOrigin && !state.awaitingOrigin)) {
    state = { ...state, ideaDestination: undefined, pendingPlace: undefined, pendingTopic: undefined, fromCity: "Delhi" };
    if (!state.destination) return plain(state, "Leaving from Delhi. Where would you like to travel?", INTERVIEW_CHIPS.destination);
  }
  if (state.destination && !state.awaitingOrigin && /^(?:new )?delhi[. !?]*$/i.test(text) && !state.pendingPlace) {
    return plain({ ...state, pendingPlace: "Delhi", plan: null, feasibility: null },
      "Are you visiting Delhi instead, or leaving from Delhi for " + state.destination + "?", ["Visiting Delhi", "Leaving from Delhi"]);
  }
  const enteringDelhi = !state.awaitingOrigin && !origin &&
    ((delhi && (!direct.destination || /\bto (?:new )?delhi\b/i.test(text))) ||
      (state.pendingPlace && (visiting || topic)));
  // Only the current user turn may create advisory intent. A prior request
  // without a place may be completed by a bare city, not by unrelated text.
  const requested = topic ?? (text.length <= 40 && (delhi || canonicalIdeasDestination(text)) ? state.pendingTopic : undefined);
  if (enteringDelhi || (state.ideaDestination === "Delhi" && !direct.destination && !origin && !direct.askOrigin)) {
    const visitingDelhi = state.ideaDestination === "Delhi";
    const days = visitingDelhi ? direct.days : null;
    const next = setSlot({ ...initialPlannerState(), ideaDestination: "Delhi", fromCity: direct.fromCity, days });
    // A visit prompt asks for duration. Honour a number or day-count reply
    // locally; no group size, quote or external advice turn is implied.
    if (days && (days !== state.days || /\b(?:days?|nights?|din|itinerary)\b/i.test(text)) && !requested) {
      return plain(next, "For " + days + " days in Delhi, keep the first day close to your stay. " +
        (days > 2 ? "Use " + (days === 3 ? "the middle day" : "the next " + (days - 2) + " days") +
          " to explore one area at a time. " : "") +
        "Leave the last morning flexible for the journey home.",
        ["What should I pack?", "Questions to ask the operator", "I’m leaving from Delhi"]);
    }
    if (requested) return advice(next, "Delhi", requested);
    // A sentence expressing a visit is more specific than the bare city
    // prompt. Romanized Hindi uses the same small, local advisory intent;
    // neither the phrase itself nor trip details go to the external model.
    const asksToVisit = delhi && /\b(?:ghu+mne|gho+mne|ghu+mna|gho+mna|go (?:to|sightseeing)|visit(?:ing)?|jana hai|jaana hai)\b/i.test(text);
    if (!requested && asksToVisit) return {
      ...advice(next, "Delhi", "pacing"),
      reply: "I can help plan your visit to Delhi. Start with one part of the city each day so you spend less time in traffic. How many days do you have?",
    };

    const choices = ["Plan my days", "What should I pack?", "I’m leaving from Delhi"];
    if (visiting || (state.ideaDestination && !delhi)) {
      return plain(next, "You’re visiting Delhi. I can help with sightseeing, packing or planning questions, but I can’t quote a Delhi package. What would help most?", choices);
    }
    return { ...plain(next, "The demo doesn’t have a Delhi package estimate. I can still help plan your visit to Delhi. What would you like to know?", choices), ideaDestination: "Delhi" };
  }
  if (requested && !direct.budgetFlexible && !direct.destination && !state.destination && !state.awaitingOrigin)
    return plain({ ...state, pendingTopic: requested }, "Which destination is this for?", INTERVIEW_CHIPS.destination);

  if (direct.destination || originAnswer || state.awaitingOrigin) {
    state = { ...state, ideaDestination: undefined, pendingPlace: undefined, pendingTopic: undefined };
  }
  // autoGroundTurn clears a waived total; also cancel any pending per-person
  // amount here, before a later answer can multiply it by the party size.
  if (direct.budgetFlexible && state.perPersonInr) state = { ...state, perPersonInr: undefined };
  // Hold a per-person amount separately until we know the party size.
  const destination = direct.destination || state.destination;
  const perPerson = /\b(?:per\s+person|pp|prati\s+vyakti|each|per\s+head)\b/i.test(text);
  if (!direct.pax && perPerson && direct.budgetInr) {
    const single = extractParametersFromTurn(text, { ...state, pax: 1, budgetInr: null }).budgetInr;
    if (single) {
      const waiting = setSlot({ ...state, destination, days: direct.days, fromCity: direct.fromCity,
        perPersonInr: single, budgetInr: null, budgetFlexible: false, plan: null, feasibility: null });
      return destination ? plain(waiting, "How many travellers should I count at " + rupees(single) + " each?", INTERVIEW_CHIPS.pax)
        : plain(waiting, "Which destination is this budget for?", INTERVIEW_CHIPS.destination);
    }
  }
  if (state.perPersonInr && (direct.pax || direct.budgetInr)) {
    const total = direct.budgetInr || state.perPersonInr * direct.pax!;
    if (!Number.isSafeInteger(total) || total > 100000000)
      return { ...plain(state, "Enter a group budget up to ₹10,00,00,000."), blocked: true };
    state = { ...state, perPersonInr: undefined, budgetInr: total };
  }
  const g = autoGroundTurn(text, state);
  const next = setSlot(g.updatedState || { ...state });
  if (g.clarification) return plain(next, g.clarification, next.awaitingOrigin ? ["Delhi", "Mumbai", "Bengaluru"] : []);
  // A planning request with enough details deserves the actual itinerary,
  // not generic pacing tips from a provider that cannot see the itinerary.
  const planDays = /\b(?:plan|organise|organize|show) (?:my|our|the) days\b/i.test(text);
  if (requested && next.destination && !direct.budgetFlexible &&
      !(next.budgetFlexible && next.currentSlot === "done" && planDays))
    return advice(next, next.destination, requested);
  const { plan, feasibility } = g;
  // State keeps the current estimate; an answer to a follow-up should not carry
  // a second copy of the itinerary card into the message list.
  if (plan && /\b(?:includ(?:e|es|ed)|inclusions?|exclusions?)\b/i.test(text)) {
    const pkg = g.matchedPackages.find(p => p.slug === plan.packageSlug);
    const exclusions = pkg?.exclusions.length ? "\n\nNot included: " + pkg.exclusions.join("; ") + "." : "";
    const included = plan.inclusions.map(i => "- " + i).join("\n");
    return plain(next, "Included in " + plan.title + ":\n" + included + exclusions + "\n\n" + plan.transportSummary, followUps.slice(0, 2));
  }
  if (next.destination && /\b(?:hotels?|stays?)\b/i.test(text)) {
    const hotels = g.matchedHotels.slice().sort((a, b) => a.pricePerNight - b.pricePerNight).slice(0, 3);
    const detail = hotels.length > 1
      ? "Here are the lowest sample nightly rates, per room. Meals are shown alongside each stay."
      : hotels.length === 1
        ? "Only one stay is listed, so there is no second hotel to compare. This is a per-room nightly estimate."
        : "There are no listed stays to compare in the sample catalog.";
    return { ...plain(next, next.destination + ": " + detail, plan ? followUps.slice(1) : []), matchedHotels: hotels };
  }
  if (next.destination && /\b(?:flights?|airfare)\b/i.test(text)) {
    const flights = demoFlights
      .filter(f => f.from === next.fromCity && f.to === next.destination)
      .sort((a, b) => a.pricePerAdult - b.pricePerAdult).slice(0, 3);
    const route = next.fromCity + " to " + next.destination;
    const reply = flights.length ? "Sample one-way fares per adult for " + route + ":\n" +
      flights.map(f => "- " + (flattenFlightSegments(f)[0]?.airline || "Flight") + ": " + rupees(f.pricePerAdult)).join("\n")
      : "There is no sample flight fare for " + route + ". I cannot confirm a live fare.";
    return plain(next, reply, plan ? followUps.slice(0, 2) : []);
  }
  if (next.destination && /\b(?:activities|things to do|what to do|excursions?)\b/i.test(text)) {
    if (next.budgetFlexible) {
      const outings = listOpenOutings(next.destination);
      if (outings.length) return plain(next, "Ideas for " + next.destination + ":\n\n" +
        outings.map(item => "- " + item).join("\n"), ["Show itinerary", "What should I pack?"]);
    }
    const activities = demoActivities.filter(a => a.destination === next.destination).slice(0, 4);
    const reply = activities.length ? "Optional activities in " + next.destination + " (sample prices per person, not added to the estimate):\n" +
      activities.map(a => "- " + a.title + " in " + a.city + ": " + rupees(a.pricePerPerson)).join("\n")
      : "No optional activities are listed for " + next.destination + " in this demo.";
    return plain(next, reply, plan ? ["Show itinerary", "Break down the cost"] : []);
  }
  if (feasibility && /\b(?:cheaper|less expensive|lower[ -]cost|save money|sasta)\b/i.test(text)) {
    const { days, pax, destination, minRequiredInr, budgetInr } = feasibility;
    if (!minRequiredInr) return plain(next, feasibility.reason);
    const limit = Math.min(minRequiredInr - 1, budgetInr);
    const alternatives = feasibility.alternatives.filter(a => a.minTotalForPaxInr <= limit).slice(0, 3);
    const shorter = days > 2 ? buildRulePlan({ destination, days: days - 1, pax, fromCity: next.fromCity, budgetInr: limit }).plan : null;
    const options = [
      ...(shorter ? [{ destination, days: shorter.days, total: shorter.estimatedTotalInr }] : []),
      ...alternatives.map(a => ({ destination: a.destination, days: a.durationDays, total: a.minTotalForPaxInr })),
    ].filter((a, i, all) => all.findIndex(b => b.destination === a.destination && b.days === a.days) === i).slice(0, 3);
    const answer = options.length
      ? "These change the length or destination. Estimated totals for " + pax + " from " + next.fromCity + ":\n" +
        options.map(o => "- " + o.destination + ", " + o.days + " days: " + rupees(o.total) + " (" + rupees(minRequiredInr - o.total) + " less)").join("\n")
      : "No lower estimate within your budget is listed for this group. Try changing the trip length or departure city.";
    return plain(next, answer, options.map(o => "Show " + o.destination + " for " + o.days + " days"));
  }
  if (feasibility?.minRequiredInr && /\b(?:breakdown|break down|costs?|how much|per person|fare split)\b/i.test(text)
      && state.currentSlot === "done" && next.budgetInr === state.budgetInr) {
    const { breakdown, minRequiredInr, perPersonMinInr, pax } = feasibility;
    const lines = [
      "Sample costs for " + pax + " from " + next.fromCity + " to " + next.destination + ":",
      "- " + (feasibility.matchingPackages.length ? "Package" : "Accommodation") + ": " + rupees(breakdown.packageOrStayFloorInr),
      "- Round-trip transport: " + rupees(breakdown.transportFloorInr),
      "- Meals and local expenses: " + rupees(breakdown.dailyGroundAndMealsInr),
      "Estimated total: " + rupees(minRequiredInr) + " (about " + rupees(perPersonMinInr) + " each). Not a live quote.",
    ];
    return plain(next, lines.join("\n"), ["Show itinerary", "Show cheaper options"]);
  }
  if (next.destination) {
    // Only show fixed-duration offers when asked for one. Filter out the
    // tool's cross-destination fallbacks and anything of a different length.
    if (!feasibility && !direct.budgetFlexible && /\bpackages?\b/i.test(text)) {
      const matches = g.matchedPackages.filter(p => p.destination === next.destination &&
        (!next.days || p.durationDays === next.days)).slice(0, 3);
      if (matches.length)
        return { ...plain(next, "These are sample packages for " + next.destination + ", not live quotes."),
          matchedPackages: matches };
    }
    if (next.currentSlot === "days")
      return plain(next, "How many days would you like in " + next.destination + "?", INTERVIEW_CHIPS.days);
    if (next.currentSlot === "pax")
      return plain(next, "How many travellers are going to " + next.destination + "?", INTERVIEW_CHIPS.pax);
    if (next.currentSlot === "budgetInr") {
      const prompt = state.currentSlot === "budgetInr"
        ? "You can skip the budget. Choose “No budget cap” for an itinerary, or type a total in rupees for a sample estimate."
        : "For " + next.days + " days in " + next.destination + " with " + next.pax +
          (next.pax === 1 ? " traveller" : " travellers") + ", do you have a total budget in mind, or should I plan without a cap?";
      return plain(next, prompt, INTERVIEW_CHIPS.budgetInr);
    }
    if (next.budgetFlexible && next.days && next.pax) {
      const { destination, days, pax, travelStyle } = next;
      const unchanged = state.budgetFlexible && state.destination === destination && state.days === days &&
        state.pax === pax && state.travelStyle === travelStyle && state.fromCity === next.fromCity;
      if (unchanged && direct.budgetFlexible && !planDays && !/\bitinerary\b/i.test(text))
        return plain(next, "Your " + days + "-day " + destination + " itinerary still has no budget cap.",
          ["Show itinerary", ...openFollowUps]);
      if (unchanged && /\b(?:includ(?:e|es|ed)|inclusions?|exclusions?)\b/i.test(text))
        return plain(next, "This is a suggested route, not a package. Stays, transport, meals and tickets are not included or reserved.",
          ["Show itinerary", "Compare hotels", "Questions to ask the operator"]);
      if (unchanged && /\b(?:how much|costs?|estimate|prices?|breakdown|break down|cheaper)\b/i.test(text))
        return plain(next, "This is an unpriced itinerary, not a package. I can show sample hotel and flight rates separately or you can set a total spending limit for an estimate.",
          ["Compare hotels", "Check flight fares", "Show itinerary"]);
      if (unchanged && !planDays && !/\b(?:itinerary|repeat|show (?:it|the plan)|day by day)\b/i.test(text))
        return plain(next, "I can adjust your " + days + "-day " + destination + " plan. Tell me a new trip length or group size, or pick a follow-up.",
          ["Show itinerary", ...openFollowUps]);
      return plain(next, buildOpenItinerary({ destination, days, pax, travelStyle }), openFollowUps);
    }
  }
  if (feasibility && !feasibility.feasible) {
    const chips = feasibility.minRequiredInr
      ? ["Set budget to " + rupees(feasibility.minRequiredInr), "Show cheaper options"] : INTERVIEW_CHIPS.destination;
    return { ...plain(next, feasibility.reason, chips), feasibility };
  }
  if (plan) {
    const unchanged = next.destination === state.destination && next.days === state.days && next.pax === state.pax
      && next.fromCity === state.fromCity && next.budgetInr === state.budgetInr && next.travelStyle === state.travelStyle;
    if (unchanged && !/\b(?:plan|show itinerary|itinerary|repeat|days?|nights?|adults?|travellers?|budget|from|trip)\b|₹/i.test(text)) {
      return plain(next, "I can compare stays, explain the estimate, or change your destination, trip length or group size. Which would help?", followUps);
    }
    const reply = "The demo estimate for " + plan.days + " days in " + plan.destination + " is "
      + rupees(plan.estimatedTotalInr) + " for " + plan.pax + (plan.pax === 1 ? " traveller" : " travellers")
      + " from " + plan.fromCity + ". This is not a reservation.";
    return { plannerState: next, plan, feasibility, reply, chips: [...followUps, "Check flight fares from " + plan.fromCity] };
  }
  const packages = g.matchedPackages.filter(p => !next.budgetInr ||
    p.pricePerPerson * (next.pax || 2) <= next.budgetInr).slice(0, 4);
  const reply = packages.length ? "Here are sample packages from the local catalog. Choose one to estimate your trip."
    : "Where would you like to go? You can also tell me how many days and who’s travelling.";
  return { ...plain(next, reply, INTERVIEW_CHIPS.destination), matchedPackages: packages };
}
