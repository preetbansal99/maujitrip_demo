import { cookies } from "next/headers";
import { digest, SESSION_COOKIE, sessionProfile } from "./demo-auth";

// Metered Send is narrower than saved trips: a host identity header or a
// browser-supplied user ID is never sufficient. Guests keep local planning.
export async function liveChatOwner(req: Request): Promise<string | null> {
  if (req.signal.aborted || req.method !== "POST" ||
      req.headers.get("origin") !== new URL(req.url).origin) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // Leave D1 failure distinguishable from a signed-out guest for the gateway.
  const profile = await sessionProfile(token);
  if (!profile?.id || req.signal.aborted) return null;
  // Preserve the original quota owner domain across the migration.
  return digest("demo:" + profile.id);
}
