// Read-only, server-side facts. Only the bundled public edition is in scope.
// Never mix prices from the illustrative planner or links from a model into these turns.
import { catalogQuery, readCatalog, readInfo, type Listing } from "../server/catalog";
import { isFlexibleBudget } from "../planner/budget";

export type ChatSource = { label: string; href: string };
export type ChatEvidence = { reply: string; sources: ChatSource[] };
type Context = { destination?: string | null; fromCity?: string | null; previousUser?: string };
type Info = Awaited<ReturnType<typeof readInfo>>[number];
type Dated = {
  capturedAt: string;
  is_active?: boolean;
  effective_date?: string | null;
  supersededAt?: string | null;
};
const date = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
});
const stamp = (record: Dated) => date.format(Date.parse(record.capturedAt));
const money = (value: number) => "₹" + value.toLocaleString("en-IN");
const normalized = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const mentions = (s: string, term: string) => (" " + s + " ").includes(" " + normalized(term) + " ");
const validSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const support: ChatSource = { label: "Draft a support question", href: "/contact" };
const unavailable = (): ChatEvidence => ({
  reply: "I can’t verify that from the demo catalogue. You can draft a question for the provider. Nothing has been sent.",
  sources: [support],
});

// A capture date supports an as-of statement, not an effective date or a current entitlement.
export function eligibleSnapshot(record: Dated, now = Date.now()) {
  return record.is_active !== false && record.supersededAt == null &&
    Number.isFinite(Date.parse(record.capturedAt)) && Date.parse(record.capturedAt) <= now &&
    (record.effective_date == null || Date.parse(record.effective_date) <= now);
}

const packageSource = (item: Listing): ChatSource => ({
  label: item.title + " · " + stamp(item), href: "/holidays/" + item.slug,
});

function describePackage(item: Listing, text: string): ChatEvidence {
  const lines = [item.title + (item.days && item.nights ? ": " + item.days + " days, " + item.nights + " nights." : ".")];
  const scope = /\b(includ\w*|exclud\w*|inclusions?|exclusions?|covers?|meals?|breakfast|lunch|dinner)\b/.test(text);
  const costs = /\b(pric\w*|costs?|how much|for (?:two|2)|rates?|tax\w*|gst|charges?)\b/.test(text);
  if (scope) {
    if (item.inclusions.length) lines.push("Included: " + item.inclusions.join("; ") + ".");
    if (item.exclusions.length) lines.push("Not included: " + item.exclusions.join("; ") + ".");
    if (!item.inclusions.length && !item.exclusions.length) lines.push("The listing doesn’t specify what’s included.");
  }
  if (costs) {
    if (item.taxStatus === "conflicting") {
      lines.push("The listing conflicts on GST. Ask the provider to confirm the total before relying on it.");
    } else if (item.pricePerPerson != null) {
      const two = /including GST/i.test(item.twoAdultTotalBasis || "") ? item.twoAdultTotalInr : null;
      lines.push("Demo listing as of " + stamp(item) + ": from " + money(item.pricePerPerson) +
        " per person" + (item.taxStatus === "additional" ? " before taxes and fees" : "") + "." +
        (two != null ? " The separate estimate for two adults is " + money(two) + " including GST, without selected dates." : "") +
        " Not a live quote.");
    } else {
      lines.push("No verified per-person price is listed.");
    }
  }
  if (item.note && (scope || costs)) lines.push(item.note);
  if (!costs && !scope && /\b(itinerary|highlights|places|stops|day \d+)\b/.test(text)) {
    const day = text.match(/\bday (\d+)\b/)?.[1];
    const stops = item.itinerary.filter(d => !day || d.day === Number(day));
    if (stops.length) lines.push(stops.map(d => "Day " + d.day + ": " + (day && d.description || d.title || d.place)).join("\n"));
    else lines.push("That day isn’t in this itinerary.");
  }
  if (/\b(available|availability|bookable|confirmed)\b/.test(text))
    lines.push("The catalogue does not verify availability for your dates.");
  return { reply: lines.join("\n"), sources: [packageSource(item)] };
}

async function packageEvidence(text: string, context: Context): Promise<ChatEvidence | null> {
  const byType = /\bpackages?\b/.test(text);
  const followUp = /^(?:how much(?: is (?:it|that|this|the trip)| does it cost)?|(?:its |the )?(?:price|cost|rate)|what (?:is |s )?the price|what about (?:tax|gst))(?: for (?:two|2)(?: adults)?)?$/.test(text)
    || /^(?:what (?:is |s )?(?:included|excluded)(?: in (?:this|the) package)?|are (?:flights|meals|tickets|trains) included|for (?:two|2)(?: adults)?|inclusions?|exclusions?|day \d+)$/.test(text);
  // A package name can occur by itself without a keyword. An exact title/slug
  // is required before reusing a previous selection, not just the last city.
  const { items } = await readCatalog("packages", catalogQuery({limit:"48"}), true);
  const listed = items.filter(item => item.status === "detail_verified" && validSlug(item.slug) && eligibleSnapshot(item));
  const matchingTitles = (query: string) => listed.filter(p => mentions(query, p.title) || mentions(query, p.slug));
  let matches = matchingTitles(text);
  if (!matches.length && followUp && context.previousUser) {
    const prior = matchingTitles(normalized(context.previousUser));
    if (prior.length === 1) matches = prior;
  }
  if (!matches.length && !byType) return null;
  if (!matches.length) {
    // Don't override an existing sample plan or its own calculation tools.
    if (/\b(this package|my package|the package|cheaper|breakdown|break down|budget|estimate|under)\b/.test(text)
        || isFlexibleBudget(text)) return null;
    const targets = listed.filter(p => p.destination && mentions(text, p.destination) &&
      !mentions(text, "from " + p.destination));
    if (!targets.length) {
      if (mentions(text, "delhi") && !mentions(text, "from delhi")) return {
        reply: "There’s no Delhi holiday package in this demo catalogue. I can still help you plan a visit or check routes from Delhi.",
        sources: [{label:"Browse holiday packages",href:"/holidays"}],
      };
      if (/^(?:show (?:me )?)?(?:holiday |tour )?packages?$/.test(text) && context.destination) {
        matches = listed.filter(p => p.destination === context.destination);
      } else if (/\b(?:in|to|for) [a-z]+/.test(text) && !/\bplan\b/.test(text)) return unavailable();
      else return null;
    } else matches = targets;
  }
  if (!matches.length) return unavailable();
  if (matches.length === 1) return describePackage(matches[0], text);
  const sample = matches.slice(0, 3);
  return {
    reply: "Which package would you like to check?\n" + sample.map(p => "• " + p.title).join("\n"),
    sources: sample.map(packageSource),
  };
}

const faqTopics: [RegExp, string][] = [
  [/\b(?:baggage|luggage|cabin bag|checked bags?)\b.*\b(?:allowance|included|limit|fee|rules?|charges?)\b/, "are-bags-always-included"],
  [/\bcheck ?in\b.*\b(?:open|time|start)\b/, "when-does-check-in-open"],
  [/\b(?:payment methods?|payment types?|pay with upi)\b/, "what-payment-types-are-advertised"],
  [/\b(?:e ticket|ticket)\b.*\bboarding pass\b/, "is-an-e-ticket-a-boarding-pass"],
  [/\bdirect flight\b.*\bnon ?stop\b/, "is-a-direct-flight-necessarily-nonstop"],
  [/\b(?:infants?|baby)\b.*\b(?:airline|fly|flight|booking)\b/, "can-infants-travel-on-a-booking"],
];

async function policyEvidence(text: string): Promise<ChatEvidence | null> {
  const refund = /\b(?:refund\w*|reimbursement|money back)\b/.test(text);
  const cancel = /\bcancel\w*\b/.test(text);
  const bus = /\b(?:bus|buses|coach)\b/.test(text);
  const holiday = /\b(?:holiday|tour|package)\b/.test(text);
  const flight = /\b(?:flight|flights|airline|airfare|fare)\b/.test(text);
  const faqs = await readInfo("faqs");
  const faqSource = (row: Info): ChatSource | null => {
    if (!row.body || !eligibleSnapshot(row)) return null;
    if (row.category === "flight") return { label: row.heading + " · " + stamp(row), href: "/flights" };
    if (faqs.filter(f => f.body).slice(0, 6).includes(row))
      return { label: row.heading + " · " + stamp(row), href: "/#faq-heading" };
    return null;
  };
  if (!refund && !cancel) {
    const topic = faqTopics.find(([pattern]) => pattern.test(text))?.[1];
    const row = faqs.find(f => normalized(f.heading) === text) ?? faqs.find(f => f.slug === topic);
    if (!row) return null;
    const source = faqSource(row);
    return source && row.body ? {reply: row.body, sources: [source]} : unavailable();
  }
  // Never intercept an account action, even if it mentions a known product.
  if (/\b(?:cancel|refund) (?:my|this|it|the)|\b(?:issue|request|process|initiate) (?:a |my )?refund\b/.test(text)) return null;
  const rows = await readInfo("policies");
  const policy = (slug: string) => rows.find(r => r.slug === slug && r.body && eligibleSnapshot(r));
  const policySource = (r: Info): ChatSource => ({ label: r.heading + " · " + stamp(r), href: "/cancellation-refund#" + r.slug });
  if (refund && (!/\brefundable\b/.test(text) || /\b(days|how long|when|time|status)\b/.test(text))) {
    const detail = policy("supplier-and-bank-processing");
    if (!detail) return unavailable();
    const sources = [policySource(detail)];
    const general = faqs.find(f => f.slug === "how-long-does-a-refund-take");
    const airline = faqs.find(f => f.slug === "when-is-a-cancelled-flight-refunded");
    for (const row of [general, flight ? airline : undefined]) {
      const ref = row && faqSource(row);
      if (ref) sources.push(ref);
    }
    if (sources.length < 2 || !general?.body || !/differ/i.test(general.body)) return unavailable();
    return {
      reply: "The FAQ and the detailed policy give different refund timelines. I can’t verify your booking or promise a date. Check the fare terms and ask the provider whether the supplier has returned the funds.",
      sources,
    };
  }
  if (!bus && !holiday && !flight) return {
    reply: "Which cancellation terms do you need: flight, bus or holiday package?", sources: [],
  };
  const row = policy(bus ? "bus-changes-and-cancellations" : holiday ? "holiday-cancellation-examples" : "cancellation-charges");
  if (!row) return unavailable();
  const reply = bus ? "Bus cancellations: " + row.body : holiday
    ? "Holiday cancellation charges depend on the booking terms and time before departure. The policy gives examples, not a complete fee schedule."
    : "I can’t confirm whether your ticket is refundable. The airline and fare class determine the rules. Some tickets allow neither refunds nor partial cancellation.";
  return {reply: reply + " Check your booking terms with the provider.", sources: [policySource(row)]};
}

async function routeEvidence(text: string): Promise<ChatEvidence | null> {
  const bus = /\b(?:bus|buses)\b/.test(text);
  if ((!bus && !/\b(?:flights?|airfare|airline)\b/.test(text)) || !/\bto\b/.test(text)) return null;
  const { items } = await readCatalog(bus ? "buses" : "flights", catalogQuery({limit:"48"}));
  const route = items.find(row => {
    if (!row.origin || !row.destination || row.status !== "route_only" || !eligibleSnapshot(row)) return false;
    return [row.origin, row.fromCode].some(a => a && [row.destination, row.toCode].some(b =>
      b && (mentions(text, a + " to " + b) || mentions(text, "to " + b + " from " + a))));
  });
  if (!route || !route.origin || !route.destination) {
    return /\b(?:from [a-z]+ to [a-z]+|[a-z]+ to [a-z]+ (?:flights?|buses|bus))\b/.test(text) ? unavailable() : null;
  }
  const params = new URLSearchParams({from:route.fromCode || route.origin, to:route.toCode || route.destination});
  return {
    reply: route.title + " is listed as a " + (bus ? "bus" : "flight") + " route only. This demo can’t verify fares, times or seat availability.",
    sources: [{label: route.title + " · " + stamp(route), href: (bus ? "/bus?" : "/flights?") + params}],
  };
}

export async function chatEvidence(raw: string, context: Context = {}): Promise<ChatEvidence | null> {
  const text = normalized(raw);
  if (!text || /\b(?:book (?:it|this|my|now)|make a payment|cancel (?:my|this|it)|refund (?:my|this)|issue a refund)\b/.test(text)) return null;
  try {
    const evidence = await policyEvidence(text) ?? await packageEvidence(text, context) ?? await routeEvidence(text);
    if (evidence) return evidence;
    if (/\b(?:live|real time|current|now|tonight|today|available|availability|vacancy)\b/.test(text) &&
        /\b(?:flights?|buses|bus|fare[s]?|hotels?|rooms?|seats?|tickets?|activities|activity|rate[s]?)\b/.test(text)) {
      return {
        reply: "I can’t verify live prices or availability. Check your dates directly with the provider, or draft a question here.",
        sources: [support],
      };
    }
    return null;
  } catch {
    // No accidental fallback to an unrelated estimate or provider on a failed lookup.
    return unavailable();
  }
}
