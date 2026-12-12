import { env } from "cloudflare:workers";
import { createHash, randomUUID } from "node:crypto";
import type { TripPlan } from "../planner/engine";

type TripSummary = { id: string; title: string; createdAt: string };
type SavedTrip = { id: string; createdAt: string; plan: TripPlan };

export async function saveSnapshot(owner: string, snapshot: TripPlan) {
  const encoded = JSON.stringify(snapshot);
  const hash = createHash("sha256").update(encoded).digest("hex");
  const id = randomUUID();
  // The cap and insert share one SQLite statement. The second statement finds
  // an existing trip even when the user has already reached the 100-trip cap.
  const [, match] = await env.DB.batch<{id: string}>([
    env.DB.prepare(`INSERT INTO trips(id, owner, created_at, fingerprint, title, snapshot)
      SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM trips WHERE owner=?) < 100
      ON CONFLICT(owner, fingerprint) DO NOTHING`)
      .bind(id, owner, new Date().toISOString(), hash, snapshot.title, encoded, owner),
    env.DB.prepare("SELECT id FROM trips WHERE owner=? AND fingerprint=?").bind(owner, hash),
  ]);
  const row = match.results[0];
  return row ? {id: row.id, created: row.id === id} : null;
}

export async function listSnapshots(owner: string): Promise<TripSummary[]> {
  const {results} = await env.DB.prepare(`SELECT id, title, created_at AS createdAt
     FROM trips WHERE owner=? ORDER BY created_at DESC, id LIMIT 100`)
    .bind(owner).all<TripSummary>();
  return results;
}

export async function getSnapshot(owner: string, id: string): Promise<SavedTrip | null> {
  const row = await env.DB.prepare(`SELECT id, created_at AS createdAt, snapshot
    FROM trips WHERE owner=? AND id=?`).bind(owner, id)
    .first<{id:string;createdAt:string;snapshot:string}>();
  return row ? {id:row.id, createdAt:row.createdAt, plan:JSON.parse(row.snapshot)} : null;
}

export async function deleteSnapshot(owner: string, id: string): Promise<boolean> {
  const {meta} = await env.DB.prepare("DELETE FROM trips WHERE owner=? AND id=?").bind(owner,id).run();
  return meta.changes === 1;
}

export async function readNote(owner: string) {
  return (await env.DB.prepare("SELECT note FROM preferences WHERE owner=?")
    .bind(owner).first<{note:string}>())?.note ?? "";
}

export async function appendNote(owner: string, text: string) {
  const row = await env.DB.prepare(`INSERT INTO preferences(owner,note) VALUES(?,?)
    ON CONFLICT(owner) DO UPDATE SET note=preferences.note || char(10) || excluded.note
    WHERE length(preferences.note)+1+length(excluded.note)<=2000 RETURNING note`)
    .bind(owner,text).first<{note:string}>();
  return row?.note ?? null;
}
