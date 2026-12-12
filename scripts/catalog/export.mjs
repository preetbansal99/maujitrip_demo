// Build a portable read-only-review copy from the pinned dataset. No user
// accounts, authentication materials, personal plans or app logs are copied.
import {DatabaseSync} from "node:sqlite";
import {existsSync,mkdirSync,readFileSync} from "node:fs";
import {localSQL,verify} from "./prepare.mjs";

const input=JSON.parse(readFileSync("lib/server/catalog-reviewed.json","utf8"));
const target=process.argv[2]||"work/maujitrip-catalog.sqlite";
mkdirSync("work",{recursive:true});
if(existsSync(target)) throw new Error("Choose a new export path; existing files won't be overwritten.");
const sql=localSQL(input);
verify(input,sql);
const db=new DatabaseSync(target);
try{
  db.exec("PRAGMA foreign_keys=ON;");
  db.exec(readFileSync("drizzle/0002_catalog.sql","utf8"));
  db.exec(sql);
  const check=db.prepare("PRAGMA integrity_check").get();
  if(check.integrity_check!=="ok"||db.prepare("PRAGMA foreign_key_check").all().length) throw new Error("Invalid SQLite export");
  console.log({target,edition:input.digest,check:check.integrity_check});
}finally{db.close();}
