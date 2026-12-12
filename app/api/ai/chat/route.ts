import { json, badOrigin } from "@/lib/server/http";
import { chatTurn, readTripContext } from "@/lib/ai/chat-turn";
import { chatEvidence } from "@/lib/ai/chat-evidence";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import type { ChatAdvice } from "@/lib/server/chat-gateway";

export const runtime = "nodejs";
const MAX_BYTES = 64 * 1024;
const MAX_TURNS = 10;
const failure = (status: number, code: string, error: string) =>
  json({ ok: false, error, code }, status);
const stopped = () => failure(499, "CANCELLED", "Message cancelled.");
const tooLarge = () => failure(413, "TOO_LARGE", "Shorten your message or start a new chat.");

// Don't buffer unbounded bodies or keep reading after Stop, even if a client
// sends a chunked request with no Content-Length. Never log the transcript.
async function readChat(req: Request) {
  if (req.signal.aborted) return stopped();
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return failure(415, "NOT_JSON", "Send this message as JSON.");
  if (Number(req.headers.get("content-length")) > MAX_BYTES) return tooLarge();
  const reader = req.body?.getReader();
  if (!reader) return failure(400, "MISSING_BODY", "A chat message is required.");
  const stop = () => { void reader.cancel().catch(() => undefined); };
  req.signal.addEventListener("abort", stop, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let raw = "", bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (req.signal.aborted) return stopped();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) { stop(); return tooLarge(); }
      raw += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(raw + decoder.decode());
    if (body && typeof body === "object" && !Array.isArray(body))
      return body as Record<string, unknown>;
  } catch {
    if (req.signal.aborted) return stopped();
  } finally {
    req.signal.removeEventListener("abort", stop);
    reader.releaseLock();
  }
  return failure(400, "INVALID_JSON", "The planner could not read this request.");
}

export async function POST(req: Request) {
  if (badOrigin(req)) return failure(403, "BAD_ORIGIN", "Use this site's planner.");
  const body = await readChat(req);
  if (body instanceof Response) return body;
  if (body.liveAi === true && req.headers.get("origin") !== new URL(req.url).origin)
    return failure(403, "BAD_ORIGIN", "Use this site's planner.");
  if ((body.liveAi !== undefined && typeof body.liveAi !== "boolean") ||
      Object.keys(body).some(key => !["messages", "plannerState", "liveAi", "requestId"].includes(key)))
    return failure(400, "INVALID_REQUEST", "Unsupported chat options.");
  if (!Array.isArray(body.messages) || !body.messages.length)
    return failure(400, "MISSING_MESSAGE", "A chat message is required.");
  if (body.messages.length > MAX_TURNS) return tooLarge();
  const questions: string[] = [];
  for (const m of body.messages) {
    if (!m || (m.role !== "assistant" && m.role !== "user") || typeof m.content !== "string")
      return failure(400, "INVALID_HISTORY", "Invalid chat history.");
    if (m.content.length > 4000) return tooLarge();
    if (m.role === "user") questions.push(m.content.trim());
  }
  const text = questions.pop();
  if (body.messages.at(-1).role !== "user" || !text)
    return failure(400, "MISSING_MESSAGE", "Enter a question.");
  let state = readTripContext(body.plannerState);
  if (!state) return failure(400, "INVALID_CONTEXT", "Invalid trip details. Start a new chat.");

  // A supplied snapshot belongs to this thread only. If omitted (e.g. on
  // edit/retry), rebuild from this request's user turns, never assistant claims.
  // Replaying history cannot spend quota, reach a model or authorize a price.
  if (body.plannerState == null) {
    for (const prior of questions) {
      if (req.signal.aborted) return stopped();
      if (prior) state = chatTurn(prior, state).plannerState;
    }
  }
  if (req.signal.aborted) return stopped();
  const { blocked, ideaTopic, ...turn } = chatTurn(text, state);
  const ideaDestination = turn.ideaDestination || turn.plannerState.ideaDestination ||
    turn.plannerState.destination || undefined;
  let liveAi: ChatAdvice = { status: "local" };
  if (!blocked && !sensitiveTripText(text)) {
    // Evidence wins over the model. Resolve exact records from the server's
    // catalogue, never from a link, amount, or assistant reply in history.
    const previousUser = questions.at(-1);
    const evidence = await chatEvidence(text, {
      destination: state.ideaDestination || state.destination,
      fromCity: state.fromCity,
      previousUser: previousUser && !sensitiveTripText(previousUser) ? previousUser : undefined,
    });
    if (req.signal.aborted) return stopped();
    if (evidence) {
      return json({
        ok: true, source: "demo-rules", ...evidence, liveAi, plannerState: state,
        plan: null, feasibility: null, chips: [],
      });
    }

    // Only the server's distinct, validated advisory intent can trigger a
    // request. No request for a bare place, edit history or intake slot.
    if (body.liveAi === true && turn.ideaDestination && ideaTopic) {
      const { chatAdvice } = await import("@/lib/server/chat-gateway");
      liveAi = await chatAdvice(req, body.requestId, turn.ideaDestination, ideaTopic);
      if (req.signal.aborted) return stopped();
    }
  }
  // Keep authoritative business cards separate from optional AI suggestions.
  // Pure guidance replaces the local fallback, not a second chat response.
  return json({
    ok: true, ...turn, ideaDestination, liveAi,
    source: liveAi.status === "live" ? "openrouter-free" : "demo-rules",
    reply: liveAi.status === "live" && !turn.plan ? liveAi.text : turn.reply,
  });
}
