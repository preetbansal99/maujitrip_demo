import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import { canonicalIdeasDestination, type GuidanceContext } from "@/lib/ai/idea-destination";
import { isOutlinePlace } from "@/lib/ai/service-outline";
import { initialPlannerState, INTERVIEW_CHIPS, type PlannerState, type TripPlan } from "@/lib/planner/engine";
import type { FeasibilityResult, HolidayPackage, HotelItem } from "@/data/inventory";

import { catalogueDraftPlaces } from "./catalogue-draft-places";

type Context = Omit<PlannerState, "plan" | "feasibility"> & GuidanceContext;
type Stay = Pick<HotelItem, "id" | "name" | "city" | "stars" | "mealPlan" | "pricePerNight">;
export type Offer = Pick<HolidayPackage, "id" | "title" | "destination" | "durationDays" | "durationNights" | "hotelIncluded" | "pricePerPerson">;
type Budget = Pick<FeasibilityResult, "feasible" | "minRequiredInr" | "budgetInr" | "destination" | "days" | "pax" | "reason">;

// Historical sources identify read-only turns. Only deliberately submitted
// Groq messages and their completed replies may enter the current request.
export const STUDIO_SOURCE = "studio-groq-v1";

export interface ThreadMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "studio-live" | "studio-apinex-v1" | typeof STUDIO_SOURCE;
  before?: Context;
  flaky?: boolean;
  plan?: TripPlan;
  feasibility?: Budget;
  packages?: Offer[];
  hotels?: Stay[];
  ideaDestination?: string;
  liveAi?: { status: string; text?: string };
  sources?: { label: string; href: string }[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ThreadMessage[];
  plannerState: Context;
  chips: string[];
}

export interface Notebook {
  sessions: ChatSession[];
  activeId: string;
}

export const CHAT_KEY = "mauji-demo:chats:v1";
export const ACTIVE_KEY = "mauji-demo:active-chat:v1";
export const WELCOME = "msg-welcome";
export const HISTORY_LIMIT = 20;
export const PRIVACY_MESSAGE = "Remove any phone numbers, email addresses, ID or payment details and passwords before sending.";

export function chatStorageKeys(scope?: string) {
  const suffix = scope ? ":" + encodeURIComponent(scope) : "";
  return { chatKey: CHAT_KEY + suffix, activeKey: ACTIVE_KEY + suffix };
}

// Deep links supply a recognized place only, never a model prompt or a chat turn.
export function catalogueDraft(search: string): string {
  const params = new URLSearchParams(search);
  const values = params.getAll("destination");
  if (values.length !== 1 || values[0].length > 40) return "";
  const city = values[0].trim().toLowerCase();
  const place = ["Delhi", ...INTERVIEW_CHIPS.destination, ...catalogueDraftPlaces].find(name => name.toLowerCase() === city);
  return place ? `Plan a trip to ${place}` : "";
}

function validPlace(value: unknown): string | undefined {
  return typeof value === "string" && canonicalIdeasDestination(value) === value ? value : undefined;
}

function context(value: unknown): Context {
  const defaults = initialPlannerState();
  const state = (value && typeof value === "object" ? value : defaults) as Context;
  const amount = (x: unknown, low: number, high: number) =>
    typeof x === "number" && Number.isSafeInteger(x) && x >= low && x <= high ? x : null;
  const word = (x: unknown) => typeof x === "string" && x.length < 80 && !sensitiveTripText(x) ? x : null;
  return {
    phase: state.phase === "guiding" ? "guiding" : "interview",
    currentSlot: ["destination", "days", "pax", "budgetInr", "done"].includes(state.currentSlot) ? state.currentSlot : "destination",
    destination: state.destination === "Delhi" ? null : validPlace(state.destination) ?? null,
    ideaDestination: validPlace(state.ideaDestination),
    outlineDestination: isOutlinePlace(state.outlineDestination) ? state.outlineDestination : undefined,
    pendingPlace: validPlace(state.pendingPlace),
    pendingTopic: state.pendingTopic === "packing" || state.pendingTopic === "pacing" || state.pendingTopic === "planning"
      ? state.pendingTopic : undefined,
    perPersonInr: amount(state.perPersonInr, 1, 100000000) ?? undefined,
    days: amount(state.days, 2, 21),
    pax: amount(state.pax, 1, 20),
    budgetInr: amount(state.budgetInr, 1, 100000000),
    // A missing number alone means "not answered", including in old chats.
    // Carry an explicit choice through Send, Regenerate and notebook restore.
    budgetFlexible: state.budgetFlexible === true && state.budgetInr == null && state.perPersonInr == null
      ? true : undefined,
    travelStyle: word(state.travelStyle),
    fromCity: word(state.fromCity) || defaults.fromCity,
    awaitingOrigin: state.awaitingOrigin === true,
  };
}

// Local storage is editable. Do not restore arbitrary links, live badges,
// secrets or provider-controlled metadata from a cached response.
export const sourcePath = /^\/(?:holidays(?:\/[a-z0-9-]+)?|cancellation-refund#[a-z0-9-]+|(?:flights|bus)(?:\?from=[a-zA-Z+]+&to=[a-zA-Z+]+)?|#faq-[a-z0-9-]+|contact)$/;
const statuses = new Set(["live", "guest", "limited", "unavailable", "unconfigured", "local"]);

function provenance({ liveAi, sources }: Pick<ThreadMessage, "liveAi" | "sources">) {
  const out: Pick<ThreadMessage, "liveAi" | "sources"> = {};
  if (liveAi && statuses.has(liveAi.status)) {
    if (liveAi.status !== "live") out.liveAi = { status: liveAi.status };
    else if (typeof liveAi.text === "string" && liveAi.text.trim() && liveAi.text.length <= 1200 &&
      !sensitiveTripText(liveAi.text)) out.liveAi = { status: "live", text: liveAi.text };
  }
  if (Array.isArray(sources)) out.sources = sources.filter(s =>
    typeof s?.label === "string" && s.label.trim() && s.label.length <= 120 && !sensitiveTripText(s.label) &&
    typeof s.href === "string" && s.href.length <= 200 && sourcePath.test(s.href)
  ).slice(0, 3).map(({ label, href }) => ({ label, href }));
  return out;
}

export function freshSession(id = "chat-" + crypto.randomUUID()): ChatSession {
  return {
    id, title: "New trip chat",
    messages: [{ id: WELCOME, role: "assistant", content: "Which destination would you like to explore?" }],
    plannerState: context(null),
    chips: INTERVIEW_CHIPS.destination,
  };
}

// Keep a stable first render; the browser notebook is read only during hydration.
export const EMPTY_NOTEBOOK = { sessions: [freshSession("chat-initial")], activeId: "chat-initial" };

function validChips(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((s): s is string => typeof s === "string" && !!s.trim() && s.length <= 200 && !sensitiveTripText(s)))].slice(0, 24)
    : [];
}

// A partially written legacy card must not prevent opening the whole notebook.
// Retain only the attachment fields the client renders, not the entire catalogue.
function attachments(value: ThreadMessage): Partial<ThreadMessage> {
  const { plan: p, feasibility: f, packages, hotels } = value;
  const out: Partial<ThreadMessage> = {};
  const strings = (...xs: unknown[]) => xs.every(x => typeof x === "string");
  const numbers = (...xs: unknown[]) => xs.every(Number.isFinite);
  if (p && strings(p.title, p.destination, p.travelStyle, p.hotelName, p.transportSummary) &&
    numbers(p.days, p.pax, p.nights, p.budgetInr, p.estimatedTotalInr, p.perPersonInr, p.hotelPricePerNight) &&
    (!p.fromCity || typeof p.fromCity === "string") &&
    Array.isArray(p.daysList) && p.daysList.length === p.days && p.daysList.every(d =>
      d && numbers(d.day) && strings(d.title, d.stayCity, d.summary))) out.plan = p;
  if (f && f.feasible === false && strings(f.destination, f.reason) && numbers(f.days, f.pax, f.minRequiredInr, f.budgetInr)) {
    const { destination, reason, feasible, days, pax, minRequiredInr, budgetInr } = f;
    out.feasibility = { destination, reason, feasible, days, pax, minRequiredInr, budgetInr };
  }
  if (Array.isArray(packages)) out.packages = packages.filter(p => p &&
    strings(p.id, p.destination, p.title, p.hotelIncluded) && numbers(p.durationDays, p.durationNights, p.pricePerPerson)
  ).slice(0, 3).map(({ id, title, hotelIncluded, destination, durationDays, durationNights, pricePerPerson }) =>
    ({ id, title, hotelIncluded, destination, durationDays, durationNights, pricePerPerson }));
  if (Array.isArray(hotels)) out.hotels = hotels.filter(h => h &&
    strings(h.id, h.city, h.name, h.mealPlan) && numbers(h.stars, h.pricePerNight)
  ).slice(0, 3).map(({ id, name, city, stars, mealPlan, pricePerNight }) => ({ id, name, city, stars, mealPlan, pricePerNight }));
  return out;
}

function restoreMessage(m: ThreadMessage): ThreadMessage[] {
  if (!m || typeof m.id !== "string" || typeof m.content !== "string" || !["user", "assistant"].includes(m.role)) return [];
  const { id, role, content } = m;
  if (sensitiveTripText(content)) return [];
  // Transcript provenance is for selecting recent context, not authorisation.
  // Don't reinstate cards, links or a separate legacy tip as model output.
  if ((m.source === STUDIO_SOURCE || m.source === "studio-live" || m.source === "studio-apinex-v1") && id !== WELCOME && !m.flaky) {
    const turn: ThreadMessage = { id, role, content, source: m.source };
    if (role === "user" && m.before) turn.before = context(m.before);
    return [turn];
  }
  if (role === "user") {
    return [{ id, role, content, before: m.before ? context(m.before) : undefined }];
  }
  return [{ id, role, content, flaky: !!m.flaky, ideaDestination: validPlace(m.ideaDestination),
    ...provenance(m), ...attachments(m) }];
}

export function readNotebook(scope?: string): Notebook {
  if (typeof window === "undefined") return EMPTY_NOTEBOOK;
  try {
    const { chatKey, activeKey } = chatStorageKeys(scope);
    const list: ChatSession[] = JSON.parse(localStorage.getItem(chatKey) || "[]");
    const sessions: ChatSession[] = [];
    if (Array.isArray(list)) {
      for (const s of list) {
        if (!s || typeof s.id !== "string" || !s.id || sessions.some(x => x.id === s.id) ||
          typeof s.title !== "string" || !Array.isArray(s.messages) || !s.plannerState) continue;
        const messages = s.messages.flatMap(restoreMessage);
        if (!messages.length) continue;
        if (messages[0].id !== WELCOME) messages.unshift(freshSession(s.id).messages[0]);
        const plannerState = context(s.plannerState);
        // The prior release kept Delhi on the reply only. Recover that single
        // safe hint, not any quote, account field or previous AI preference.
        if (!plannerState.destination && !plannerState.pendingPlace && !plannerState.ideaDestination && !plannerState.outlineDestination &&
            messages.at(-1)?.ideaDestination === "Delhi") plannerState.ideaDestination = "Delhi";
        const chips = validChips(s.chips);
        // Upgrade the old amount-only prompt without replaying a stored turn
        // or replacing unrelated suggestions (e.g. packing or hotel questions).
        const oldBudgetChoices = plannerState.currentSlot === "budgetInr" && chips.length > 0 &&
          chips.every(chip => /^₹[\d,]+$/.test(chip));
        sessions.push({
          id: s.id,
          title: sensitiveTripText(s.title) ? "Trip chat" : s.title,
          messages, plannerState, chips: oldBudgetChoices ? INTERVIEW_CHIPS.budgetInr : chips,
        });
        if (sessions.length >= HISTORY_LIMIT + (sessions[0].messages.length === 1 ? 1 : 0)) break;
      }
    }
    const active = localStorage.getItem(activeKey);
    if (sessions.length) return { sessions, activeId: sessions.find(s => s.id === active)?.id ?? sessions[0].id };
  } catch { /* Storage unavailable or legacy data malformed. */ }
  const fresh = freshSession();
  return { sessions: [fresh], activeId: fresh.id };
}

// Text alternatives keep Copy and Listen useful when the visible reply includes a card.
export function replyText(msg: ThreadMessage): string {
  const lines = [msg.content];
  if (msg.liveAi?.status === "live" && msg.liveAi.text && msg.liveAi.text !== msg.content)
    lines.push("", "AI suggestions:", msg.liveAi.text);
  if (msg.sources?.length) lines.push("", "Sources: " + msg.sources.map(s => s.label).join("; "));
  const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
  const { plan, feasibility } = msg;
  if (plan) {
    lines.push("", plan.title, "Estimate per person: " + rupees(plan.perPersonInr),
      "Stay: " + plan.hotelName, "Transfers: " + plan.transportSummary,
      ...plan.daysList.map(d => "Day " + d.day + ": " + d.title + " (" + d.stayCity + ")\n" + d.summary));
  }
  if (feasibility?.minRequiredInr) {
    lines.push("Budget: " + rupees(feasibility.budgetInr) + " · Minimum: " + rupees(feasibility.minRequiredInr));
  }
  for (const h of msg.hotels ?? []) lines.push(h.name + ", " + h.city + ": " + rupees(h.pricePerNight) + "/night · " + h.mealPlan);
  for (const p of msg.packages ?? []) lines.push(p.title + " · " + p.durationDays + " days · " + rupees(p.pricePerPerson) + "/person");
  return lines.join("\n");
}

export type StudioLiveFailure = "not_configured" | "rate_limited" | "unavailable" | "invalid_request"
  | "studio_minute_limit" | "studio_daily_limit" | "free_model_unavailable";

export class StudioLiveError extends Error {
  constructor(readonly code: StudioLiveFailure) {
    super(code);
    this.name = "StudioLiveError";
  }
}

function validLiveText(text: unknown, max: number): text is string {
  return typeof text === "string" && text.length <= max && !!text.trim() && !sensitiveTripText(text);
}

// A legacy chat was saved on the promise that its transcript would stay local.
// Include only complete new exchanges from this chat and the deliberate Send
// or Retry. Never forward the welcome, an interrupted prompt, cards or notes.
function studioRequestBody(history: ThreadMessage[]) {
  const current = history.at(-1);
  if (current?.role !== "user" || current.source !== STUDIO_SOURCE || current.flaky || current.id === WELCOME ||
      !validLiveText(current.content, 4000))
    throw new StudioLiveError("invalid_request");
  const messages = [{ role: current.role, content: current.content.trim() }] as Pick<ThreadMessage, "role" | "content">[];
  let remaining = 12_000 - messages[0].content.length;
  for (let i = history.length - 2; i >= 1 && messages.length < 11; i--) {
    const reply = history[i], prompt = history[i - 1];
    if (reply.role !== "assistant" || prompt.role !== "user" || reply.id === WELCOME ||
        reply.source !== STUDIO_SOURCE || prompt.source !== STUDIO_SOURCE || reply.flaky || prompt.flaky ||
        !validLiveText(prompt.content, 4000) || !validLiveText(reply.content, 8000)) continue;
    remaining -= prompt.content.length + reply.content.length;
    if (remaining < 0) break;
    messages.unshift({ role: "user", content: prompt.content }, { role: "assistant", content: reply.content });
    i--;
  }
  // Control characters expand when escaped, even below the character cap.
  const encoder = new TextEncoder();
  let body = JSON.stringify({ messages });
  while (messages.length > 1 && encoder.encode(body).length > 65_536) {
    messages.splice(0, 2);
    body = JSON.stringify({ messages });
  }
  return body;
}

/** One explicit send = one first-party request. Failures belong to the UI,
 * never to chat history, and never trigger a scripted answer or paid retry. */
export async function requestStudioLiveReply(chat: ChatSession, signal: AbortSignal): Promise<ChatSession> {
  try {
    signal.throwIfAborted();
    const response = await fetch("/api/ai/planner-live", {
      method: "POST", signal, redirect: "error", cache: "no-store",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), "X-Planner-Contract": "groq-v1" },
      body: studioRequestBody(chat.messages),
    });
    if (!response.headers.get("content-type")?.includes("application/json")) throw new StudioLiveError("unavailable");
    const data = await response.json() as { reply?: unknown; error?: unknown } | null;
    signal.throwIfAborted();
    if (response.status !== 200 || data?.error !== undefined) {
      const code = data?.error;
      throw new StudioLiveError(code === "not_configured" || code === "rate_limited" || code === "invalid_request" ||
        code === "studio_minute_limit" || code === "studio_daily_limit" || code === "free_model_unavailable"
        ? code : "unavailable");
    }
    if (!validLiveText(data?.reply, 8000)) throw new StudioLiveError("unavailable");
    const user = chat.messages[chat.messages.length - 1];
    return {
      ...chat, chips: [],
      messages: [...chat.messages.slice(0, -1), { ...user, source: STUDIO_SOURCE },
        { id: "msg-reply-" + crypto.randomUUID(), role: "assistant", content: data.reply.trim(), source: STUDIO_SOURCE }],
    };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof StudioLiveError) throw error;
    throw new StudioLiveError("unavailable");
  }
}

export async function requestReply(chat: ChatSession, signal: AbortSignal, options?: {liveAi?: boolean}): Promise<ChatSession> {
  const last = chat.messages.at(-1);
  if (last?.role !== "user") throw Error("Missing user question");
  if (sensitiveTripText(last.content)) {
    const warning: ThreadMessage = { id: "msg-warning-" + crypto.randomUUID(), role: "assistant", content: PRIVACY_MESSAGE };
    return { ...chat, title: sensitiveTripText(chat.title) ? "Trip chat" : chat.title,
      messages: [...chat.messages.slice(0, -1), warning] };
  }
  // Legacy notebooks have no pre-turn snapshot. Let the backend reconstruct
  // context from the bounded user history instead of reusing a later estimate.
  const messages = chat.messages.filter(m =>
    m.role === "user" && !m.flaky && !sensitiveTripText(m.content)).slice(last.before ? -2 : -8)
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  const requestId = crypto.randomUUID();
  const body = () => JSON.stringify({ messages, plannerState: last.before ? context(last.before) : undefined,
    liveAi: options?.liveAi === true, requestId });
  const encoder = new TextEncoder();
  while (messages.length > 1 && encoder.encode(body()).length > 60_000) messages.shift();
  const response = await fetch("/api/ai/chat", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: body(), signal,
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw Error("Planner unavailable");
  const data = await response.json() as {
    ok?: boolean; reply?: string; flaky?: boolean;
    plannerState?: Context; chips?: string[]; ideaDestination?: string;
    liveAi?: ThreadMessage["liveAi"]; sources?: ThreadMessage["sources"];
    plan?: TripPlan; feasibility?: FeasibilityResult; matchedPackages?: HolidayPackage[]; matchedHotels?: HotelItem[];
  };
  if (!data?.ok || typeof data.reply !== "string" || !data.reply.trim()) throw Error("No reply");
  const msg: ThreadMessage = {
    id: "msg-reply-" + crypto.randomUUID(), role: "assistant", content: data.reply, flaky: !!data.flaky,
    ideaDestination: validPlace(data.ideaDestination), ...provenance(data),
  };
  Object.assign(msg, attachments({ ...msg, plan: data.plan, feasibility: data.feasibility, packages: data.matchedPackages, hotels: data.matchedHotels }));
  return {
    ...chat, messages: [...chat.messages, msg],
    plannerState: data.plannerState ? context(data.plannerState) : chat.plannerState,
    chips: validChips(data.chips),
  };
}
