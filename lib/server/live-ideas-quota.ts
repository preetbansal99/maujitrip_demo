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

// Keep headroom below Groq's published 8,000 TPM / 30 RPM. The 65-second
// reservation also covers up to five seconds between local claim and dispatch.
const minuteMs = 65_000;
const studioTokens = 7_000;
const studioRequests = 24;
const rollingCheck = `
  SELECT count(*) < ? AND coalesce(sum(token_budget), 0) + ? <= ? AS allowed
  FROM groq_minute_usage WHERE reserved_at > ?
`;
const reserveGroq = reserve
  .replace("(slot, day, owner_hash, request_hash)", "(slot, day, owner_hash, request_hash, groq_at, groq_tokens)")
  .replace("date('now'), ?, ?", "date('now'), ?, ?, ?, ?")
  .replace("  ON CONFLICT", "     AND (" + rollingCheck + ")\n  ON CONFLICT")
  .replace("request_hash = excluded.request_hash", "request_hash = excluded.request_hash, groq_at = excluded.groq_at, groq_tokens = excluded.groq_tokens");

// Call immediately before dispatch. Never retry an accepted turn, even on an
// upstream timeout: the provider may already have counted the attempt.
export async function reserveLiveIdeas(
  db: D1Database,
  owner: string,
  requestId: string,
  usage: keyof typeof ownerLimits = "tips",
  groq?: { at: number; tokens: number },
): Promise<"allowed" | "limited" | "minute" | "duplicate" | "unavailable"> {
  if (typeof owner !== "string" || !/^[a-f0-9]{64}$/.test(owner) ||
      !validRequestId(requestId) || !Object.hasOwn(ownerLimits, usage)) return "unavailable";
  if (groq && (usage !== "conversation" || !Number.isSafeInteger(groq.at) || groq.at < 0 ||
      !Number.isSafeInteger(groq.tokens) || groq.tokens < 1 || groq.tokens > studioTokens)) return "unavailable";
  try {
    const hash = digest("live-ideas:" + owner);
    const requestHash = digest("live-ideas:turn:" + owner + ":" + requestId.toLowerCase());
    const daily = [siteLimit, hash, ownerLimits[usage], requestHash] as const;
    const rolling = groq ? [studioRequests, groq.tokens, studioTokens, groq.at - minuteMs] as const : null;
    let changes: number;
    if (groq && rolling) {
      // RETURNING is for the directly reserved row, independent of trigger writes.
      const slot = await db.prepare(reserveGroq + " RETURNING slot")
        .bind(hash, requestHash, groq.at, groq.tokens, ...daily, ...rolling).first<{slot: number}>();
      if (slot && (!Number.isInteger(slot.slot) || slot.slot < 1 || slot.slot > siteLimit))
        return "unavailable";
      changes = slot ? 1 : 0;
    } else {
      const result = await db.prepare(reserve).bind(hash, requestHash, ...daily).run();
      if (result.success !== true) return "unavailable";
      changes = result.meta.changes;
    }
    if (changes === 1) return "allowed";
    if (changes === 0) {
      // This read only explains a *denied* attempt. It cannot authorize one.
      const replay = await db.prepare(
        "SELECT 1 FROM live_ideas_quota WHERE day = date('now') AND request_hash = ?",
      ).bind(requestHash).first();
      if (replay) return "duplicate";
      if (rolling) {
        const dailyCount = await db.prepare(`SELECT count(*) AS total,
          count(CASE WHEN owner_hash = ? THEN 1 END) AS owner_total
          FROM live_ideas_quota WHERE day = date('now')`).bind(hash)
          .first<{ total: number; owner_total: number }>();
        if (!dailyCount) return "unavailable";
        if (dailyCount.total < siteLimit && dailyCount.owner_total < ownerLimits[usage])
          return "minute";
      }
      return "limited";
    }
  } catch { /* DB or migration unavailable: no network and no raw logs. */ }
  return "unavailable";
}
