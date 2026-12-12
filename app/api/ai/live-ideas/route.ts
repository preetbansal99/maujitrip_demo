import { env } from "cloudflare:workers";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

// Compatibility for older cached clients. This flag only reports a binding,
// not a working model or a valid session. Generation is main-chat only.
export async function GET() {
  return json({ enabled: !!(env["openrouter-api-key"]?.trim() || env.OPENROUTER_API_KEY?.trim()) });
}

export async function POST() {
  return json({ error: "Trip advice now runs in the planner. Refresh the page and send your question there." }, 410);
}
