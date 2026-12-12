// node --experimental-strip-types --test scripts/qa/live-ideas-quota.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { reserveLiveIdeas, validRequestId } from "../../lib/server/live-ideas-quota.ts";

function fixture(t, oldSchema = false) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const root = new URL("../../drizzle/", import.meta.url);
  const { entries } = JSON.parse(readFileSync(new URL("meta/_journal.json", root), "utf8"));
  const migrate = tag => sql.exec(readFileSync(new URL(tag + ".sql", root), "utf8"));
  for (const { tag, idx } of entries) if (!oldSchema || idx < 4) migrate(tag);

  // Real SQLite statements; only adapt the D1 result envelope.
  const db = {
    prepare: (query) => ({
      bind: (...args) => ({
        async run() {
          await Promise.resolve();
          return { success: true, meta: sql.prepare(query).run(...args) };
        },
        async first() { return sql.prepare(query).get(...args) ?? null; },
      }),
    }),
  };
  return { db, sql, migrate };
}

const owner = n => n.toString(16).padStart(64, "0");
const turn = "7ed18a32-e21f-44e7-9727-245770b1468f";
const burst = (db, count, userAt, turnAt = () => randomUUID()) => Promise.all(
  Array.from({ length: count }, (_, i) => reserveLiveIdeas(db, owner(userAt(i)), turnAt(i))),
);
const rows = sql => sql.prepare("SELECT * FROM live_ideas_quota ORDER BY slot").all();

test("only UUID v4 turn IDs can claim a slot; malformed owners and IDs fail closed", async t => {
  const { db, sql } = fixture(t);
  for (const bad of [null, "", "alice", owner(1) + "x"]) {
    assert.equal(await reserveLiveIdeas(db, bad, turn), "unavailable");
  }
  for (const bad of [null, undefined, 42, [], "x", turn + "x", turn.replace("-44", "-14"),
    turn.replace("-97", "-07"), turn + "\n", turn.replace("2", "z")]) {
    assert.equal(validRequestId(bad), false);
    assert.equal(await reserveLiveIdeas(db, owner(0), bad), "unavailable");
  }
  assert.equal(rows(sql).length, 0);
});

test("burst of identical retries charges once, no raw turn or owner, same UUID is isolated per owner", async t => {
  const { db, sql } = fixture(t);
  const first = await burst(db, 64, () => 0, i => i % 2 ? turn.toUpperCase() : turn);
  assert.equal(first.filter(x => x === "allowed").length, 1);
  assert.equal(first.filter(x => x === "duplicate").length, 63);
  assert.equal(await reserveLiveIdeas(db, owner(1), turn), "allowed");
  const records = rows(sql);
  assert.equal(records.length, 2);
  assert.deepEqual(Object.keys(records[0]), ["slot", "day", "owner_hash", "request_hash", "groq_at", "groq_tokens"]);
  for (const [i, r] of records.entries()) {
    assert.match(r.owner_hash, /^[a-f0-9]{64}$/);
    assert.match(r.request_hash, /^[a-f0-9]{64}$/);
    assert.notEqual(r.owner_hash, owner(i));
    assert.notEqual(r.request_hash, r.owner_hash);
  }
  assert.notEqual(records[0].request_hash, records[1].request_hash);
  assert.equal(JSON.stringify(records).includes(turn), false);
  assert.throws(() => sql.exec("UPDATE live_ideas_quota SET request_hash = (SELECT request_hash FROM live_ideas_quota WHERE slot=1) WHERE slot=2"), /UNIQUE/);
});

test("rejected owner attempts leave the rest of the site budget intact; conflicts remain duplicates at capacity", async t => {
  const { db, sql } = fixture(t);
  const first = await burst(db, 21, () => 0, i => i === 0 ? turn : randomUUID());
  assert.equal(first.filter(x => x === "allowed").length, 5);
  assert.equal(first.filter(x => x === "limited").length, 16);
  const records = rows(sql);
  assert.equal(records.length, 5);
  assert.equal(await reserveLiveIdeas(db, owner(0), turn), "duplicate");
  const rest = await burst(db, 100, i => i + 1);
  assert.equal(rest.filter(x => x === "allowed").length, 35);
  assert.equal(rest.filter(x => x === "limited").length, 65);
  assert.deepEqual(rows(sql).slice(0, 5), records);
  assert.equal(rows(sql).length, 40);
  assert.equal(await reserveLiveIdeas(db, owner(0), turn), "duplicate");
});

test("UTC rollover reuses the same 40 slots and resets limits and day-scoped turn IDs", async t => {
  const { db, sql } = fixture(t);
  assert.ok((await burst(db, 40, i => i % 8, i => i === 8 ? turn : randomUUID())).every(x => x === "allowed"));
  assert.equal(await reserveLiveIdeas(db, owner(10), randomUUID()), "limited");
  sql.exec("UPDATE live_ideas_quota SET day = date('now', '-1 day')");
  assert.ok((await burst(db, 5, () => 0, i => i === 0 ? turn : randomUUID())).every(x => x === "allowed"));
  assert.equal(await reserveLiveIdeas(db, owner(0), randomUUID()), "limited");
  assert.ok((await burst(db, 35, i => i % 7 + 1)).every(x => x === "allowed"));
  assert.equal(await reserveLiveIdeas(db, owner(10), randomUUID()), "limited");
  assert.equal(rows(sql).length, 40);
  assert.equal(sql.prepare("SELECT count(*) n FROM live_ideas_quota WHERE day = date('now')").get().n, 40);
});

test("migration preserves in-flight 0003 rows, counts, and the original owner domain", async t => {
  const { db, sql, migrate } = fixture(t, true);
  const oldHash = createHash("sha256").update("live-ideas:" + owner(0)).digest("hex");
  for (let i = 1; i <= 4; i++) {
    sql.prepare("INSERT INTO live_ideas_quota VALUES (?, date('now'), ?)").run(i, oldHash);
  }
  assert.equal(await reserveLiveIdeas(db, owner(0), turn), "unavailable");
  const saved = rows(sql);
  migrate("0004_live_turn_idempotency");
  assert.deepEqual(rows(sql).map(x => ({...x})), saved.map(x => ({...x, request_hash: null})));
  assert.equal(await reserveLiveIdeas(db, owner(0), turn), "allowed");
  assert.equal(await reserveLiveIdeas(db, owner(0), randomUUID()), "limited");
  assert.equal(rows(sql).length, 5);
  assert.equal(rows(sql)[4].owner_hash, oldHash);
});

test("missing schema, absent database, malformed writes, or failed diagnostics fail closed", async t => {
  const { db, sql } = fixture(t);
  sql.exec("DROP TABLE live_ideas_quota");
  assert.equal(await reserveLiveIdeas(db, owner(1), turn), "unavailable");
  assert.equal(await reserveLiveIdeas(undefined, owner(1), turn), "unavailable");
  for (const result of [{ success: false, meta: { changes: 1 } }, { success: 1, meta: { changes: 1 } },
    { success: true }, { success: true, meta: { changes: 2 } }, { success: true, meta: { changes: 0 } }]) {
    const fake = { prepare: () => ({ bind: () => ({ run: async () => result }) }) };
    assert.equal(await reserveLiveIdeas(fake, owner(1), turn), "unavailable");
  }
});

test("shared Groq rolling token gate is atomic, preserves quota and spans UTC rollover", async t => {
  const { db, sql } = fixture(t);
  const now = Date.now();
  const outcomes = await Promise.all(Array.from({length: 40}, (_, i) =>
    reserveLiveIdeas(db, owner(i), randomUUID(), "conversation", { at: now, tokens: 2300 })));
  assert.equal(outcomes.filter(x => x === "allowed").length, 3);
  assert.equal(outcomes.filter(x => x === "minute").length, 37);
  assert.equal(rows(sql).length, 3, "Minute denials consume no daily slots");
  assert.equal(sql.prepare("SELECT sum(token_budget) AS total FROM groq_minute_usage").get().total, 6900);
  sql.exec("UPDATE live_ideas_quota SET day=date('now','-1 day')");
  assert.equal(await reserveLiveIdeas(db, owner(99), randomUUID(), "conversation",
    { at: now + 64_999, tokens: 101 }), "minute", "Daily reset does not clear minute slots");
  assert.equal(await reserveLiveIdeas(db, owner(99), randomUUID(), "conversation",
    { at: now + 65_000, tokens: 2300 }), "allowed");
  assert.equal(sql.prepare("SELECT count(*) AS total FROM groq_minute_usage").get().total, 1);
});

test("Groq count cap reserves no more than 24 requests below token ceiling, excluding duplicates", async t => {
  const { db, sql } = fixture(t);
  const estimate = { at: Date.now(), tokens: 200 };
  for (let i = 0; i < 24; i++)
    assert.equal(await reserveLiveIdeas(db, owner(i), turn, "conversation", estimate), "allowed");
  assert.equal(await reserveLiveIdeas(db, owner(0), turn, "conversation", estimate), "duplicate");
  assert.equal(await reserveLiveIdeas(db, owner(24), turn, "conversation", estimate), "minute");
  assert.equal(rows(sql).length, 24);
  assert.equal(sql.prepare("SELECT count(*) AS total FROM groq_minute_usage").get().total, 24);
});
