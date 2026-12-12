// Server-only D1 writer. No SQL or row data is accepted from HTTP clients.
import { createHash } from "node:crypto";

export const columns = {
  catalog_sources: ["id","url"],
  catalog_items: ["id","source_id","kind","slug","title","destination","city","country","domestic",
    "origin","origin_code","destination_code","days","nights","amount_paise","list_price_paise",
    "two_adult_total_paise","min_travellers","max_travellers","hotel_stars","meal_plan",
    "price_basis","tax_note","summary","status","detail_url","listing_url","source_section",
    "note","category","code","expires_on","display_count"],
  catalog_itinerary: ["item_id","day","title","description","place","hotel","meal_codes"],
  catalog_item_details: ["item_id","field","position","value"],
  catalog_info: ["id","source_id","section","slug","category","heading","body"],
} as const;

export type Table = keyof typeof columns;
type Row = (string|number|null)[];
export type PreparedCatalog = {
  digest:string;
  capturedAt:string;
  tables:Record<Table,Row[]>;
};
export const tableOrder = Object.keys(columns) as Table[];

export function catalogDigest({capturedAt,tables}:Omit<PreparedCatalog,"digest">) {
  // JSON bundlers can reorder object keys; hash an ordered tuple, not an object.
  return createHash("sha256").update(JSON.stringify([capturedAt,...tableOrder.map(t=>tables[t])])).digest("hex");
}

export function catalogStatements(snapshot:PreparedCatalog) {
  const {digest,capturedAt,tables} = snapshot;
  if (!digest || !tables.catalog_items.length || digest !== catalogDigest(snapshot))
    throw new Error("No reviewed catalogue is pinned, or the digest is invalid.");
  const statements:{sql:string;params:(string|number)[]}[] = [
    {sql:"INSERT INTO catalog_editions(digest,captured_at) VALUES (?,?) ON CONFLICT(digest) DO NOTHING",
     params:[digest,capturedAt]},
  ];
  for (const table of tableOrder) {
    const fields = columns[table];
    const select = fields.map((_,i)=>`json_extract(value,'$[${i}]')`).join(",");
    const sql = `INSERT INTO ${table}(edition,${fields.join(",")}) SELECT ?,${select} FROM json_each(?) WHERE 1 ON CONFLICT DO NOTHING`;
    // Keep the hex-encoded equivalent for local Wrangler below 100 kB per
    // statement. The Worker only binds two parameters per chunk.
    let chunk:string[] = [], bytes=2;
    const flush=()=>{
      if(chunk.length) statements.push({sql,params:[digest,"["+chunk.join(",")+"]"]});
      chunk=[]; bytes=2;
    };
    for (const row of tables[table]) {
      if (row.length !== fields.length) throw new Error(`Wrong column count in ${table}`);
      const line = JSON.stringify(row);
      const n = new TextEncoder().encode(line).length+1;
      if (n>44000) throw new Error(`Row too large in ${table}`);
      if (bytes+n > 44000) flush();
      bytes+=n;chunk.push(line);
    }
    flush();
  }
  // Readers only see a complete snapshot. The idempotent, strictly newer
  // edition swap is also safe if a local CLI import was interrupted mid-file.
  const checks = tableOrder.map(t=>`(SELECT count(*) FROM ${t} WHERE edition=?)=?`);
  statements.push({
    sql:`INSERT INTO catalog_active(id,edition) SELECT 1,? WHERE ${checks.join(" AND ")}
      ON CONFLICT(id) DO UPDATE SET edition=excluded.edition
      WHERE (SELECT captured_at FROM catalog_editions WHERE digest=catalog_active.edition) < ?`,
    params:[digest,...tableOrder.flatMap(t=>[digest,tables[t].length]),capturedAt],
  });
  if (statements.length>45) throw new Error("Split the capture into a staged import before using D1.");
  return statements;
}

export async function activatePinnedCatalog(db:D1Database,snapshot:PreparedCatalog){
  const active = await db.prepare("SELECT edition FROM catalog_active WHERE id=1").first<string>("edition");
  if(active && active===snapshot.digest) return "unchanged";
  const statements=catalogStatements(snapshot).map(({sql,params})=>db.prepare(sql).bind(...params));
  const results = await db.batch(statements);
  if(results.at(-1)?.meta.changes===1) return "activated";
  const next = await db.prepare("SELECT edition FROM catalog_active WHERE id=1").first<string>("edition");
  return next===snapshot.digest ? "unchanged":"conflict";
}
