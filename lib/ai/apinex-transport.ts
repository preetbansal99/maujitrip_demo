// Server only. No client input may select a host, a model or a credential.
import { env } from "cloudflare:workers";
import { sensitiveTripText } from "./chat-privacy";

type Message = { role: "system" | "user" | "assistant"; content: string };
type Failure = "not_configured" | "unauthorized" | "free_quota_exhausted" | "rate_limited" | "unavailable";
type Result = { text: string } | { error: Failure };
const unavailable = { error: "unavailable" } as const;
// https://apinex.bond/models/free-deepseek-v4-1-flash/llms.txt
// Dropping the free/ prefix would select a separately priced model.
const model = "free/deepseek-v4.1-flash";
const endpoint = "https://api.apinex.bond/v1/chat/completions";
const maxResponseBytes = 64 * 1024;

function credential(): string {
  const binding = env.apinex;
  const key = typeof binding === "string" ? binding.trim() : "";
  // Do not send a key from the previous provider to a different service.
  if (key && !/^sk-apx[!-~]{1,506}$/.test(key)) {
    console.warn("planner-live: APInex credential format not recognized");
    return "";
  }
  return key;
}

export function liveChatConfigured(): boolean {
  return !!credential();
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function containsSecret(text: string, key: string) {
  return text.includes(key) || /\b(?:sk-(?:apx|or-)\S+|Bearer\s+\S+)/i.test(text);
}

type RequestProfile = "greeting" | "planner";

function payload(messages: Message[], key: string, profile: RequestProfile): string | null {
  // The route supplies a scrubbed system message and at most eleven turns.
  // Rebuild the body instead of forwarding optional fields from the client.
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 12 || messages.length % 2) return null;
  let remaining = 12_000;
  const transcript: Message[] = [];
  for (const [i, message] of messages.entries()) {
    const role = !i ? "system" : i % 2 ? "user" : "assistant";
    if (!message || message.role !== role || typeof message.content !== "string") return null;
    const content = message.content;
    if (content.length > (i === 0 ? 16_000 : i % 2 ? 4_000 : 8_000) ||
        !content.trim() || containsSecret(content, key)) return null;
    if (i) {
      remaining -= content.length;
      if (remaining < 0 || sensitiveTripText(content)) return null;
    }
    transcript.push({ role, content });
  }
  const body = JSON.stringify({ model, messages: transcript, max_tokens: profile === "greeting" ? 64 : 2400, stream: false });
  return new TextEncoder().encode(body).byteLength <= 96 * 1024 ? body : null;
}

// Bound decoded bytes as well as Content-Length (possibly absent/compressed).
async function readCompletion(response: Response, signal: AbortSignal): Promise<unknown> {
  if (!response.body || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "") ||
      Number(response.headers.get("content-length")) > maxResponseBytes) return null;
  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0, raw = "";
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) return signal.aborted ? null : JSON.parse(raw + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) return null;
      raw += decoder.decode(value, { stream: true });
    }
    return null;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

// APInex reports wallet costs separately from weighted free allowance tokens.
// No routing option or price cap is inferred from unsupported provider fields.
function reportsCharge(fields: Record<string, unknown>) {
  return ["cost", "cost_usd", "cost_tokens", "wallet_balance_charge"].some(name => {
    const value = fields[name];
    return value != null && value !== 0 && !(typeof value === "string" && /^0+(?:\.0+)?$/.test(value));
  });
}

function answer(data: unknown, key: string): Result {
  if (!record(data) || data.error || !Array.isArray(data.choices) || data.choices.length !== 1) return unavailable;
  if ("model" in data && data.model !== model) {
    console.warn("planner-live: APInex model mismatch");
    return unavailable;
  }
  if (reportsCharge(data) || (data.usage != null && (!record(data.usage) || reportsCharge(data.usage)))) {
    console.warn("planner-live: APInex unexpected billing metadata");
    return unavailable;
  }
  const choice: unknown = data.choices[0];
  if (!record(choice) || choice.error || choice.finish_reason !== "stop") return unavailable;
  const message = choice.message;
  if (!record(message) || message.role !== "assistant" || message.refusal || message.function_call ||
      (message.tool_calls != null && !(Array.isArray(message.tool_calls) && !message.tool_calls.length)) ||
      typeof message.content !== "string" || message.content.length > 8_000) return unavailable;
  // Ignore reasoning_content, usage and all other provider metadata.
  const text = message.content.trim();
  if (!text || containsSecret(text, key) || /<\/?(?:think|thinking|reasoning)\b/i.test(text) ||
      /\p{Cc}/u.test(text.replace(/[\r\n\t]/g, "")) || sensitiveTripText(text)) return unavailable;
  return { text };
}

export async function requestLiveChat(
  messages: Message[], signal?: AbortSignal, profile: RequestProfile = "planner",
): Promise<Result> {
  if (signal?.aborted) return unavailable;
  const key = credential();
  if (!key) return { error: "not_configured" };
  const body = payload(messages, key, profile);
  if (!body) return unavailable;

  const controller = new AbortController();
  const interrupted = new Promise<null>(resolve => {
    controller.signal.addEventListener("abort", () => resolve(null), { once: true });
  });
  const stop = () => controller.abort();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 25_000);
  let response: Response | null = null;
  try {
    // One attempt, even if the free pool is at capacity. Never forward the
    // Authorization header to a redirect, a paid route or another provider.
    const pending = fetch(endpoint, {
      method: "POST", redirect: "manual", signal: controller.signal,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body,
    });
    response = await Promise.race([pending, interrupted]);
    if (!response || controller.signal.aborted) {
      if (!signal?.aborted) console.warn("planner-live: APInex timeout");
      return unavailable;
    }
    if (response.redirected || (response.status >= 300 && response.status < 400)) {
      console.warn("planner-live: APInex redirect refused");
      return unavailable;
    }
    if (response.status !== 200) {
      // Never inspect or log upstream error bodies, headers or URLs.
      console.warn("planner-live: APInex upstream HTTP " + response.status);
      if (response.status === 429) return { error: "rate_limited" };
      if (response.status === 401 || response.status === 403) return { error: "unauthorized" };
      if (response.status === 402) return { error: "free_quota_exhausted" };
      return unavailable;
    }
    const data = await readCompletion(response, controller.signal);
    const result = controller.signal.aborted ? unavailable : answer(data, key);
    if ("error" in result && !signal?.aborted) {
      console.warn(controller.signal.aborted ? "planner-live: APInex timeout" : "planner-live: APInex completion not accepted");
    }
    return result;
  } catch {
    if (!signal?.aborted) {
      console.warn(controller.signal.aborted ? "planner-live: APInex timeout" :
        response ? "planner-live: APInex response unreadable" : "planner-live: APInex network error");
    }
    return unavailable;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    void response?.body?.cancel().catch(() => {});
  }
}
