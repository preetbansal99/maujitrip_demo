import { canonicalIdeasDestination } from "./idea-destination";
import { sensitiveTripText } from "./chat-privacy";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const deadlineMs = 8_000;
const maxResponseBytes = 32 * 1024;
const unavailable = { kind: "unavailable" } as const;
const topics = {
  pacing: "Ways to pace sightseeing and breaks on a multi-day trip",
  packing: "A short packing checklist with weather and activity checks",
  planning: "Questions to confirm with a tour operator before travel",
} as const;
export type IdeaTopic = keyof typeof topics;
export function isIdeaTopic(value: unknown): value is IdeaTopic {
  return typeof value === "string" && Object.hasOwn(topics, value);
}

export function freeIdeasRequest(destination: string, topic: IdeaTopic) {
  // Enforce the allowlist again at the outbound boundary, even for non-HTTP callers.
  if (typeof destination !== "string" || destination.length > 40 ||
      canonicalIdeasDestination(destination) !== destination || !isIdeaTopic(topic)) {
    throw new RangeError("Choose a listed destination and topic.");
  }
  return {
    model: "openrouter/free",
    provider: {
      allow_fallbacks: false,
      data_collection: "deny",
      max_price: { prompt: 0, completion: 0, request: 0 },
    },
    messages: [
      { role: "system", content: "Give one to three brief general travel tips in plain English, one per line. Do not ask the traveller for details or discuss spending or estimates. No markdown, links, contact details, price quotes, schedules, availability or booking claims, legal rules or personal advice. Never request personal information or claim verification." },
      { role: "user", content: JSON.stringify({ destination, topic: topics[topic] }) },
    ],
    max_tokens: 220,
    stream: false,
  };
}

// Bound decoded bytes too: Content-Length can be missing or describe a compressed body.
async function readCompletion(response: Response, signal: AbortSignal): Promise<unknown> {
  if (!response.body || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "") ||
      Number(response.headers.get("content-length")) > maxResponseBytes) return null;

  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let text = "";
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) return signal.aborted ? null : JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) return null;
      text += decoder.decode(value, { stream: true });
    }
    return null;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

// Only display short plain-text suggestions, never provider metadata, partial
// output, tool calls or links. The UI also labels the content as unverified.
function travelTips(data: unknown, key: string): string | null {
  if (!record(data) || data.error || !Array.isArray(data.choices)) return null;
  const choice: unknown = data.choices[0];
  if (!record(choice) || choice.error || (choice.finish_reason !== undefined && choice.finish_reason !== "stop")) return null;
  const message = choice.message;
  if (!record(message) || message.refusal || message.function_call ||
      (message.role !== undefined && message.role !== "assistant") ||
      (message.tool_calls != null && !(Array.isArray(message.tool_calls) && message.tool_calls.length === 0)) ||
      typeof message.content !== "string" || message.content.length > 1200) return null;
  const text = message.content.normalize("NFKC").trim();
  if (!text || text.length > 1200 || text.includes(key) || sensitiveTripText(text) || text.split(/\r?\n/).filter(line => line.trim()).length > 3) return null;
  if (/[\p{Cc}\p{Cf}]/u.test(text.replace(/\r?\n/g, "")) || /[<>@`\[\]\\\p{Sc}]/u.test(text)) return null;
  if (/(?:https?:|www\.|mailto:|tel:|\b[\w-]+\.[a-z]{2,}\b|(?:\d[\s().-]*){7})/i.test(text)) return null;
  if (/\b(?:inr|usd|eur|rupees?|rs\.?\s*\d|verified|guaranteed|confirmed|booked|available now|password|otp|api key|credit card|send money)\b/i.test(text)) return null;
  if (/\b(?:send|provide|share|enter|upload)\s+(?:me\s+)?(?:the\s+|your\s+)?(?:passports?|contact|phone|card|bank|personal|identity|login|account|email|mobile)\b/i.test(text)) return null;
  if (/\b(?:payment|price[ds]?|fares?|costs?|discounts?|availability|reservations?|refunds?|pin code|cvv|passcode|maujitrip)\b/i.test(text)) return null;
  // The provider has no trip financial context. Reject advice that tries to
  // reopen intake or quote a total, even without a currency symbol.
  if (/\b(?:budgets?|spending|spend limit|estimates?|estimated|quotes?|quoted|lakh[s]?|dollars?|rupiah|idr)\b|\b\d+(?:,\d{2,3})+\b|\b\d{4,}\b|\b\d+(?:\.\d+)?k\b/i.test(text)) return null;
  return text;
}

export type ProviderEvent = {
  outcome: "validated" | "rejected" | "throttled" | "overloaded" | "authentication" |
    "billing" | "http" | "cancelled" | "timeout" | "network";
  inputTokens?: number;
  outputTokens?: number;
};

function tokenCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value < 1_000_000 ? value : undefined;
}

export async function fetchFreeIdeas(
  key: string, destination: string, topic: IdeaTopic, signal: AbortSignal, request = fetch,
  observe?: (event: ProviderEvent) => void,
) {
  if (!key.trim() || signal.aborted) return unavailable;
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, deadlineMs);
  let response: Response | undefined;
  try {
    response = await request(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(freeIdeasRequest(destination, topic)),
      redirect: "error",
      signal: controller.signal,
    });
    if (controller.signal.aborted) {
      observe?.({ outcome: signal.aborted ? "cancelled" : "timeout" });
      return unavailable;
    }
    if (response.redirected || response.status !== 200) {
      const code = response.status;
      observe?.({ outcome: code === 429 ? "throttled" : code === 503 ? "overloaded" :
        code === 401 || code === 403 ? "authentication" : code === 402 ? "billing" : "http" });
      return code === 429 ? { kind: "limited" } as const : unavailable;
    }
    const data = await readCompletion(response, controller.signal);
    const text = travelTips(data, key);
    const usage = record(data) && record(data.usage) ? data.usage : undefined;
    observe?.({
      outcome: signal.aborted ? "cancelled" : controller.signal.aborted ? "timeout" : text ? "validated" : "rejected",
      inputTokens: tokenCount(usage?.prompt_tokens), outputTokens: tokenCount(usage?.completion_tokens),
    });
    return text && !controller.signal.aborted ? { kind: "live" as const, text } : unavailable;
  } catch {
    // Don't leak provider details or retry on failure, including quota/timeouts.
    observe?.({ outcome: signal.aborted ? "cancelled" : controller.signal.aborted ? "timeout" :
      response?.status === 200 ? "rejected" : "network" });
    return unavailable;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
    void response?.body?.cancel().catch(() => {});
  }
}
