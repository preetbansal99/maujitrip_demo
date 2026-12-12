import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL(process.argv[2] || "http://127.0.0.1:4577");
assert.ok(["127.0.0.1", "localhost", "terminal.local"].includes(base.hostname), "Use the local QA instance only.");
const manifest = JSON.parse(await readFile(new URL("../../docs/research/discovered-routes.json", import.meta.url)));
const paths = [...manifest.routes, { path: "/account" }, { path: "/planner" }];
const seen = new Set();
const unique = paths.filter(({path}) => !seen.has(path) && seen.add(path));
const errors = [];
const get = path => fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(15_000) });
for (let i=0; i<unique.length; i+=6) {
  await Promise.all(unique.slice(i,i+6).map(async item => {
    try {
      const expected = item.kind === "excluded-invalid-source" ? 404 : 200;
      const response = await get(item.path);
      assert.equal(response.status, expected);
      if (expected === 200) assert.match(await response.text(), /MaujiTrip/);
      else await response.body?.cancel();
    } catch (error) {
      errors.push([item.path, String(error)]);
    }
  }));
}
assert.deepEqual(errors, [], "Unexpected local route outcomes");
const root = await (await get("/")).text();
assert.doesNotMatch(root, /\/_next\/static\/chunks\/link-[\w-]+\.js/, "Native page links must not load the framework Link module.");
for (const href of ["/flights", "/hotels", "/bus", "/holidays", "/planner"]) {
  assert.ok(root.includes('href="'+href+'"'), "Missing native link to "+href);
}
const search = await get("/flights?from=DEL&to=BOM&trip=round");
assert.equal(search.status,200);
assert.match(await search.text(),/Outbound/);
console.log(`${unique.length}/${unique.length} expected route outcomes; native links and round-trip search verified.`);
