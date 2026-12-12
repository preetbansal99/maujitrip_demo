import { createHash } from "node:crypto";

const siteLimit = 40;
// Keep a single site-wide pool. The legacy tips endpoint stays at five;
// Studio needs room for several follow-up turns in a conversation.
const ownerLimits = { tips: 5, conversation: 12 } as const;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function validRequestId(value: unknown): value is string {
  return typeof value === "string" && value.length === 36 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// D1 serializes writes: one statement claims the request ID AND one of the
// account/site slots. NULL request hashes from before migration still count.
// Reuse the same 40 rows on future UTC days, even after failed attempts.
const reserve = `
  INSERT INTO live_ideas_quota (slot, day, owner_hash, request_hash)
  SELECT coalesce(max(slot), 0) + 1, date('now'), ?, ?
  FROM live_ideas_quota
  WHERE day = date('now')
  HAVING count(*) < ?
     AND count(CASE WHEN owner_hash = ? THEN 1 END) < ?
     AND count(CASE WHEN request_hash = ? THEN 1 END) = 0
  ON CONFLICT(slot) DO UPDATE SET
    day = excluded.day, owner_hash = excluded.owner_hash, request_hash = excluded.request_hash
  WHERE live_ideas_quota.day < excluded.day
`;

// Call immediately before dispatch. Never retry an accepted turn, even on an
// upstream timeout: the provider may already have counted the attempt.
export async function reserveLiveIdeas(
  db: D1Database,
  owner: string,
  requestId: string,
  usage: keyof typeof ownerLimits = "tips",
): Promise<"allowed" | "limited" | "duplicate" | "unavailable"> {
  if (typeof owner !== "string" || !/^[a-f0-9]{64}$/.test(owner) ||
      !validRequestId(requestId) || !Object.hasOwn(ownerLimits, usage)) return "unavailable";
  try {
    const hash = digest("live-ideas:" + owner);
    const requestHash = digest("live-ideas:turn:" + owner + ":" + requestId.toLowerCase());
    const result = await db.prepare(reserve)
      .bind(hash, requestHash, siteLimit, hash, ownerLimits[usage], requestHash).run();
    if (result.success !== true) return "unavailable";
    if (result.meta.changes === 1) return "allowed";
    if (result.meta.changes === 0) {
      // This read only explains a *denied* attempt. It cannot authorize one.
      const replay = await db.prepare(
        "SELECT 1 FROM live_ideas_quota WHERE day = date('now') AND request_hash = ?",
      ).bind(requestHash).first();
      return replay ? "duplicate" : "limited";
    }
  } catch { /* DB or migration unavailable: no network and no raw logs. */ }
  return "unavailable";
}
