// Local memory only: execute the actual account route & SQLite migration without sending a password anywhere.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test, after } from "node:test";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../../drizzle/0001_demo_accounts.sql", import.meta.url), "utf8"));
after(() => db.close());
const cookies = new Map();
globalThis.fetch = async () => assert.fail("No network allowed in account tests");
globalThis.plannerQA = {
  cookies,
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind: (...args) => ({
        first: () => stmt.get(...args) ?? null,
        run: () => ({meta:stmt.run(...args)}),
        all: () => ({results:stmt.all(...args)}),
      }) };
    },
    batch(statements) { return statements.map(s=>s.all()); },
  },
};
register("./planner-loader.mjs", import.meta.url);
const { POST, GET } = await import("@/app/api/account/route");
const { SESSION_COOKIE } = await import("@/lib/server/demo-auth");
const base = "https://planner.test";
const password = randomUUID();
const username = "demo.user_1";
function post(action, secret=password) {
  return POST(new Request(base + "/api/account", {
    method:"POST", headers:{origin:base,"Content-Type":"application/json"},
    body:JSON.stringify({action,username,password:secret}),
  }));
}

async function assertProfile(expected) {
  const profile = await GET();
  assert.equal(profile.status, 200);
  assert.match(profile.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await profile.json(), {username:expected});
}
function useSession(response) {
  const cookie = response.headers.get("set-cookie");
  for (const item of ["HttpOnly","Secure","SameSite=Lax","Path=/"]) assert.ok(cookie.includes(item));
  const token = cookie.split(";")[0].split("=")[1];
  assert.ok(token.length > 0);
  cookies.set(SESSION_COOKIE,{value:token});
  return token;
}
test("Account profile returns only the username; logout revokes the session and sign-in rotates it",async()=>{
  await assertProfile(null);
  assert.equal((await post("signup","abc")).status,400);
  const created = await post("signup");
  assert.equal(created.status,201);
  assert.deepEqual(await created.json(),{username});
  const initial = useSession(created);
  await assertProfile(username);
  const record = db.prepare("SELECT password_hash FROM demo_accounts WHERE username=?").get(username);
  assert.ok(record.password_hash && record.password_hash !== password);
  assert.equal((await post("signup")).status,409);
  const logout = await post("logout");
  assert.equal(logout.status,200);
  assert.match(logout.headers.get("set-cookie"),/Max-Age=0/);
  await assertProfile(null); // old token deliberately retained
  const bad = await post("login",randomUUID());
  assert.equal(bad.status,401);
  assert.equal(bad.headers.get("set-cookie"),null);
  const login = await post("login");
  assert.equal(login.status,200);
  assert.notEqual(useSession(login),initial);
  await assertProfile(username);
});
