import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, sessionProfile } from "./demo-auth";

export async function currentOwner(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    const profile = await sessionProfile(token);
    if (profile) return createHash("sha256").update("demo:" + profile.id).digest("hex");
  }
  // Existing ChatGPT-owned records are still available when signed out of the demo profile.
  const id = (await headers()).get("oai-authenticated-user-id");
  return id ? createHash("sha256").update(id).digest("hex") : null;
}
