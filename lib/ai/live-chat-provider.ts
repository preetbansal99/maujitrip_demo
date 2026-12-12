// Server only. A Workers binding is never supplied by the browser or the prompt.
import { env } from "cloudflare:workers";
import { sensitiveTripText } from "./chat-privacy";

type Message = { role: "system" | "user" | "assistant"; content: string };
type Result = { text: string } | { error: "not_configured" | "rate_limited" | "unavailable" };
const unavailable = { error: "unavailable" } as const;
const router = "openrouter/free";
const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const maxResponseBytes = 64 * 1024;

function credential(): string {
  const key = env["openrouter-api-key"];
  return typeof key === "string" ? key.trim() : "";
}

export function liveChatConfigured(): boolean {
  return !!credential();
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function transportFailure(error: unknown, response: Response | undefined, timedOut: boolean) {
  if (timedOut) return "timeout";
  if (response) return "response unreadable";
  const msg = error instanceof Error ? error.message.toLowerCase() : "";
  if (/blocked|not allowed|denied|egress|policy|disallowed|forbidden/.test(msg)) return "network policy";
  if (/invalid.{0,24}header|header.{0,24}invalid|bytestring|non.ascii|newline/.test(msg)) return "invalid authorization header";
  if (/dns|resolv|no such host/.test(msg)) return "DNS failure";
  if (/tls|certificate|ssl/.test(msg)) return "TLS failure";
  if (/redirect/.test(msg)) return "redirect refused";
  return "network error";
}

function redirectCategory(response: Response) {
  const destination = response.headers.get("location");
  if (!destination) return "without location";
  try {
    const target = new URL(destination, endpoint);
    if (target.pathname.startsWith("/cdn-cgi/")) return "verification page";
    return target.origin === new URL(endpoint).origin ? "same-origin" : "off-origin";
  } catch { return "invalid location"; }
}

// Check the decoded stream too: Content-Length can be absent or compressed.
async function readCompletion(response: Response, signal: AbortSignal): Promise<unknown> {
  if (!response.body || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "") ||
      Number(response.headers.get("content-length")) > maxResponseBytes) return null;
  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0, text = "";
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

// Never expose provider errors, reasoning, tool calls, partial turns or metadata.
function answer(data: unknown, key: string): Result {
  if (!record(data) || data.error || typeof data.model !== "string" ||
      !(data.model === router || data.model.endsWith(":free")) ||
      (record(data.usage) && data.usage.cost != null && data.usage.cost !== 0) ||
      !Array.isArray(data.choices) || data.choices.length !== 1) return unavailable;
  const choice: unknown = data.choices[0];
  if (!record(choice) || choice.error || choice.finish_reason !== "stop") return unavailable;
  const message = choice.message;
  if (!record(message) || message.role !== "assistant" || message.refusal || message.function_call ||
      (message.tool_calls != null && !(Array.isArray(message.tool_calls) && !message.tool_calls.length)) ||
      typeof message.content !== "string" || message.content.length > 8_000) return unavailable;
  const text = message.content.trim();
  if (!text || text.includes(key) || /\bsk-or-\S+|<\/?think\b/i.test(text) ||
      /\p{Cc}/u.test(text.replace(/[\r\n\t]/g, "")) || sensitiveTripText(text)) return unavailable;
  return { text };
}

export async function requestLiveChat(messages: Message[], signal?: AbortSignal): Promise<Result> {
  if (signal?.aborted) return unavailable;
  const key = credential();
  if (!key) return { error: "not_configured" };
  // The route builds a scrubbed transcript. Whitelist role + text again here
  // so no client-supplied metadata, tools, or routing options can ride along.
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 16 ||
      messages.at(-1)?.role !== "user" || messages.some((m, i) =>
        !m || (i === 0 ? m.role !== "system" : m.role !== "user" && m.role !== "assistant") ||
        typeof m.content !== "string" || m.content.length > 16_000 || !m.content.trim() ||
        m.content.includes(key) || /\bsk-or-\S+/i.test(m.content) || (i > 0 && sensitiveTripText(m.content))
      )) return unavailable;
  const body = JSON.stringify({
    model: router,
    provider: {
      max_price: { prompt: 0, completion: 0, request: 0 },
      allow_fallbacks: false,
      data_collection: "deny",
    },
    messages: messages.map(({ role, content }) => ({ role, content })),
    max_tokens: 2400,
    stream: false,
  });
  if (new TextEncoder().encode(body).byteLength > 96 * 1024) return unavailable;

  const controller = new AbortController();
  // Stop waiting for headers even if a host's fetch implementation is slow
  // to reject after abort. The same deadline also cancels a stalled body.
  const interrupted = new Promise<null>(resolve => {
    controller.signal.addEventListener("abort", () => resolve(null), { once: true });
  });
  const stop = () => controller.abort();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 25_000);
  let response: Response | null = null;
  try {
    const pending = fetch(endpoint, {
      method: "POST", redirect: "manual", signal: controller.signal,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body,
    });
    response = await Promise.race([pending, interrupted]);
    if (!response || controller.signal.aborted || response.redirected) return unavailable;
    if (response.status >= 300 && response.status < 400) {
      // Do not follow any redirect or forward the key to another host.
      console.warn("planner-live: upstream HTTP " + response.status + " redirect " + redirectCategory(response));
      return unavailable;
    }
    if (response.status === 429) return { error: "rate_limited" };
    if (response.status !== 200) {
      // A status code alone explains the failure class without leaking a
      // provider response, endpoint metadata, prompt or credential.
      console.warn("planner-live: upstream HTTP " + response.status);
      return unavailable;
    }
    const data = await readCompletion(response, controller.signal);
    const result = controller.signal.aborted ? unavailable : answer(data, key);
    if ("error" in result && !signal?.aborted) console.warn("planner-live: completion not accepted");
    return result;
  } catch (error) {
    // A failed turn never switches models or silently consumes another request.
    if (!signal?.aborted) console.warn("planner-live: upstream " + transportFailure(error, response, controller.signal.aborted));
    return unavailable;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    void response?.body?.cancel().catch(() => {});
  }
}
