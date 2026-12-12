import { env } from "cloudflare:workers";
import { canonicalIdeasDestination } from "@/lib/ai/idea-destination";
import { fetchFreeIdeas, isIdeaTopic, type ProviderEvent } from "@/lib/ai/openrouter-free";
import { liveChatOwner } from "./live-chat-owner";
import { reserveLiveIdeas, validRequestId } from "./live-ideas-quota";

export type ChatAdvice =
  | { status: "live"; text: string }
  | { status: "guest" | "unconfigured" | "limited" | "unavailable" | "local" };

// Best-effort cooldown shared by requests in this isolate. The cross-isolate
// quota and replay boundary is always D1, never an in-memory counter.
let cooldownUntil = 0;
let cooldownReason: "limited" | "unavailable" = "unavailable";
const local = { status: "local" } as const;

export async function chatAdvice(
  req: Request, requestId: unknown, destination: unknown, topic: unknown,
): Promise<ChatAdvice> {
  if (req.signal.aborted || req.headers.get("origin") !== new URL(req.url).origin ||
      !validRequestId(requestId) || typeof destination !== "string" ||
      canonicalIdeasDestination(destination) !== destination || !isIdeaTopic(topic)) return local;

  const started = Date.now();
  let outcome: ProviderEvent | undefined;
  let stage: "session" | "config" | "cooldown" | "quota" | "provider" = "session";
  let status: ChatAdvice["status"] = "unavailable";
  const fallback = (reason: Exclude<ChatAdvice["status"], "live">): ChatAdvice => {
    status = reason;
    return { status: reason };
  };
  try {
    const owner = await liveChatOwner(req);
    if (!owner) {
      status = "guest";
      return { status };
    }
    stage = "config";
    const key = env["openrouter-api-key"]?.trim() || env.OPENROUTER_API_KEY?.trim();
    if (!key) return fallback("unconfigured");
    if (req.signal.aborted) return local;
    stage = "cooldown";
    if (Date.now() < cooldownUntil) return fallback(cooldownReason);

    stage = "quota";
    const quota = await reserveLiveIdeas(env.DB, owner, requestId);
    if (quota === "duplicate") return fallback("local");
    if (quota === "limited") return fallback("limited");
    if (quota !== "allowed") return fallback("unavailable");
    if (req.signal.aborted) return local;
    stage = "provider";
    const result = await fetchFreeIdeas(key, destination, topic, req.signal, fetch, event => {
      outcome = event;
      if (event.outcome === "throttled" || event.outcome === "overloaded") {
        cooldownReason = event.outcome === "throttled" ? "limited" : "unavailable";
        cooldownUntil = Date.now() + 30_000;
      }
    });
    if (req.signal.aborted) return local;
    status = result.kind;
    if (result.kind === "live") return { status: "live", text: result.text };
    return { status: result.kind };
  } catch {
    // Storage, session and network failures must never disclose underlying errors.
    return fallback("unavailable");
  } finally {
    // No request IDs, text, location, account, credentials or provider payloads.
    // Fixed labels and bounded numeric usage only. A success event means that
    // the response cleared validation, not merely that the upstream sent HTTP 200.
    if (stage !== "session" || status !== "guest") {
      console.info(JSON.stringify({
        event: "trip-advice-v1", channel: "web", stage,
        status: req.signal.aborted ? "cancelled" : status,
        outcome: outcome?.outcome, durationMs: Math.max(0, Date.now() - started),
        inputTokens: outcome?.inputTokens, outputTokens: outcome?.outputTokens,
      }));
    }
  }
}
