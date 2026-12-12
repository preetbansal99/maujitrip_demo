import { env } from "cloudflare:workers";
import { randomUUID } from "node:crypto";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import { groqInputReservation, GROQ_INPUT_BUDGET, LiveChatInputTooLarge, prepareLiveChatRequest } from "@/lib/ai/live-chat-context";
import { GROQ_MAX_COMPLETION_TOKENS, liveChatConfigured, requestLiveChat } from "@/lib/ai/groq-transport";
import { digest } from "@/lib/server/demo-auth";
import { json } from "@/lib/server/http";
import { liveChatOwner } from "@/lib/server/live-chat-owner";
import { reserveLiveIdeas, validRequestId } from "@/lib/server/live-ideas-quota";

export const runtime = "nodejs";

type Message = { role: "user" | "assistant"; content: string };
const MAX_BYTES = 64 * 1024;
const invalid = (status = 400) => json({ error: "invalid_request" }, status);
const unavailable = (status = 503) => json({ error: "unavailable" }, status);
const limited = () => json({ error: "rate_limited" }, 429);

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// Accept only this thread's text. No system role, account profile, tool calls,
// trip quotes, links-as-attachments, model selector or provider options.
function history(body: unknown): Message[] | Response {
  if (!record(body) || Object.keys(body).length !== 1 || !Array.isArray(body.messages) ||
      !body.messages.length || body.messages.length % 2 !== 1) return invalid();
  if (body.messages.length > 11) return invalid(413);
  const messages: Message[] = [];
  let total = 0;
  for (const m of body.messages) {
    const role = messages.length % 2 === 0 ? "user" : "assistant";
    if (!record(m) || Object.keys(m).length !== 2 || m.role !== role ||
        typeof m.content !== "string" || !m.content.trim()) return invalid();
    total += m.content.length;
    if (total > 12_000 || m.content.length > (role === "user" ? 4000 : 8000)) return invalid(413);
    messages.push({ role, content: m.content.trim() });
  }
  return messages;
}

// Reject oversized streamed bodies too, even without Content-Length. A stopped
// Send must not finish reading a slow upload and dispatch it after cancellation.
async function readHistory(req: Request): Promise<Message[] | Response> {
  const type = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return invalid(415);
  if (Number(req.headers.get("content-length")) > MAX_BYTES) return invalid(413);
  const reader = req.body?.getReader();
  if (!reader) return invalid();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  req.signal.addEventListener("abort", cancel, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let raw = "", bytes = 0;
    for (;;) {
      const part = await reader.read();
      if (req.signal.aborted) return unavailable(499);
      if (part.done) return history(JSON.parse(raw + decoder.decode()));
      bytes += part.value.byteLength;
      if (bytes > MAX_BYTES) { cancel(); return invalid(413); }
      raw += decoder.decode(part.value, { stream: true });
    }
  } catch {
    cancel();
    return req.signal.aborted ? unavailable(499) : invalid();
  } finally {
    req.signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

// Ignore all forwarded identity hints. Only use the edge's connecting IP
// when the Worker provides trusted request metadata; otherwise guests share
// one pool. Neither the IP nor the guest identifier goes to the model.
function guestBucket(req: Request) {
  const cf = (req as Request & { cf?: { colo?: string } }).cf;
  const ip = cf?.colo ? req.headers.get("cf-connecting-ip") : null;
  const day = new Date().toISOString().slice(0, 10);
  return digest("studio-guest:" + day + ":" + (ip || "shared"));
}

export async function POST(req: Request) {
  if (req.method !== "POST" || req.headers.get("origin") !== new URL(req.url).origin)
    return invalid(403);
  // Cached clients disclosed a different provider. Do not forward their history.
  if (req.headers.get("x-planner-contract") !== "groq-v1")
    return json({ error: "client_outdated" }, 409);
  if (req.signal.aborted) return unavailable(499);
  const requestId = req.headers.get("idempotency-key") ?? randomUUID();
  if (!validRequestId(requestId)) return invalid();
  try {
    const turns = await readHistory(req);
    if (turns instanceof Response) return turns;
    if (!liveChatConfigured()) return json({ error: "not_configured" }, 503);
    const { messages, profile } = prepareLiveChatRequest(turns);
    if (messages.some(m => m.role !== "system" && sensitiveTripText(m.content))) return invalid();
    const owner = await liveChatOwner(req) ?? guestBucket(req);
    if (req.signal.aborted) return unavailable(499);
    const input = groqInputReservation(messages);
    if (input > GROQ_INPUT_BUDGET) return invalid(413);
    const at = Date.now();
    const quota = await reserveLiveIdeas(env.DB, owner, requestId, "conversation",
      { at, tokens: input + GROQ_MAX_COMPLETION_TOKENS[profile] });
    if (quota === "duplicate") {
      console.info("planner-live: duplicate request suppressed");
      return limited();
    }
    if (quota === "limited") {
      console.info("planner-live: Studio daily quota reached");
      return json({ error: "studio_daily_limit" }, 429);
    }
    if (quota === "minute") {
      console.info("planner-live: Studio rolling budget reached");
      const response = json({ error: "studio_minute_limit" }, 429);
      response.headers.set("Retry-After", "65");
      return response;
    }
    if (quota !== "allowed") {
      console.warn("planner-live: quota store unavailable");
      return unavailable();
    }
    if (req.signal.aborted) return unavailable(499);

    if (Date.now() - at >= 5_000 || Date.now() < at) return unavailable();

    // One attempt. Error states are machine-readable UI failures, never
    // assistant messages; even partial or unavailable responses have no reply.
    const result = await requestLiveChat(messages, req.signal, profile);
    if (req.signal.aborted) return unavailable(499);
    if ("error" in result) {
      if (result.error === "rate_limited") return limited();
      if (result.error === "free_quota_exhausted")
        return json({ error: "free_model_unavailable" }, 503);
      if (result.error === "not_configured") return json({ error: "not_configured" }, 503);
      return unavailable();
    }
    if (!result.text?.trim()) return unavailable();
    // Static trace only: a 200 from the upstream alone is not a valid answer.
    console.info("planner-live: validated reply");
    return json({ reply: result.text });
  } catch (error) {
    if (error instanceof LiveChatInputTooLarge) return invalid(413);
    // Do not serialize or log provider, credential, session or D1 exceptions.
    if (!req.signal.aborted) console.warn("planner-live: request processing failed");
    return unavailable(req.signal.aborted ? 499 : 503);
  }
}
