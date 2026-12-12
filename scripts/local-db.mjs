// Initialize a fresh, local-only Worker database. Never accept a remote target.
import {existsSync, mkdirSync, writeFileSync, readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const config = "dist/server/wrangler.json";
const state = ".wrangler/state";
const marker = state + "/maujitrip-initialized";
if (!existsSync(config)) throw Error("Build the app first: npm run build");
if (existsSync(marker)) {
  console.info("Already initialized. No changes made.");
  process.exit(0);
}
if (existsSync(state+"/v3/d1")) {
  throw Error("Existing local D1 state found. Use a fresh checkout rather than overwriting it.");
}
mkdirSync(state, {recursive:true});
const {entries} = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
for (const {tag} of entries) {
  const file = tag + ".sql";
  const result = spawnSync(process.execPath, [
    "--import","./scripts/sites-env.mjs","./node_modules/wrangler/bin/wrangler.js",
    "d1","execute","DB","--local","--config",config,"--persist-to",state,
    "--file","drizzle/"+file,
  ], {stdio:"inherit"});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error("Migration failed: "+file);
}
writeFileSync(marker, entries.at(-1).tag + "\n", {flag:"wx"});
console.info("Local D1 initialized. Start the demo with npm start.");
