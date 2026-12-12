import { env } from "cloudflare:workers";
import { createHash, pbkdf2, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "__Host-mauji-demo";
export const SESSION_SECONDS = 60 * 60 * 24 * 7;
const windowMs = 15 * 60 * 1000;
const dummySalt = "8e553d617bd9a251c4e373e10d9ab612";
const tokenPattern = /^[a-f0-9]{64}$/;
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function validCredentials(input: Record<string, unknown> | null) {
  if (!input || typeof input.username !== "string" || typeof input.password !== "string") return null;
  const username = input.username.trim().toLowerCase();
  const password = input.password;
  if (!/^[a-z0-9][a-z0-9_.-]{2,23}$/.test(username) || password.length < 8 || password.length > 128) return null;
  return { username, password };
}

export async function allowedAttempt(ip: string | null, username: string, registering: boolean) {
  const bucket = Math.floor(Date.now() / windowMs);
  const action = registering ? "signup" : "login";
  const entries = [
    [digest(action + ":ip:" + (ip || "unknown")), ip ? (registering ? 8 : 24) : 80],
    [digest(action + ":username:" + username), registering ? 6 : 12],
  ] as const;
  const commands = entries.map(([key, cap]) => env.DB.prepare(`
    INSERT INTO demo_auth_limits (key,bucket,hits) VALUES(?,?,1)
    ON CONFLICT(key) DO UPDATE SET bucket=excluded.bucket,
      hits=CASE WHEN demo_auth_limits.bucket=excluded.bucket THEN demo_auth_limits.hits+1 ELSE 1 END
    WHERE demo_auth_limits.bucket<>excluded.bucket OR demo_auth_limits.hits<?
    RETURNING hits
  `).bind(key,bucket,cap));
  commands.push(env.DB.prepare("DELETE FROM demo_auth_limits WHERE bucket<?").bind(bucket-96));
  const result = await env.DB.batch(commands);
  return result[0].results.length > 0 && result[1].results.length > 0;
}

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve,reject) => {
    pbkdf2(password, Buffer.from(salt,"hex"), 100000, 32, "sha256", (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function registerDemo(username: string, password: string): Promise<string | null> {
  const salt = randomBytes(16).toString("hex");
  const key = (await derive(password,salt)).toString("hex");
  const id = randomUUID();
  const result = await env.DB.prepare("INSERT INTO demo_accounts (id,username,salt,password_hash) VALUES (?,?,?,?) ON CONFLICT (username) DO NOTHING")
    .bind(id,username,salt,key).run();
  return result.meta.changes === 1 ? id : null;
}

export async function verifyDemo(username: string, password: string): Promise<string | null> {
  const account = await env.DB.prepare("SELECT id,salt,password_hash FROM demo_accounts WHERE username=?").bind(username)
    .first<{id:string;salt:string;password_hash:string}>();
  const derived = await derive(password,account?.salt || dummySalt);
  const expected = account ? Buffer.from(account.password_hash,"hex") : Buffer.alloc(32);
  return timingSafeEqual(derived,expected) && account ? account.id : null;
}

export async function sessionProfile(token: string | undefined) {
  if (!token || !tokenPattern.test(token)) return null;
  return env.DB.prepare(`SELECT a.id, a.username FROM demo_sessions AS s
    JOIN demo_accounts AS a ON a.id=s.account_id
    WHERE s.token_hash=? AND s.expires>?`)
    .bind(digest(token),Date.now()).first<{id:string;username:string}>();
}

export async function clearSession(token: string | undefined) {
  if (token && tokenPattern.test(token)) await env.DB.prepare("DELETE FROM demo_sessions WHERE token_hash=?").bind(digest(token)).run();
}

export async function startSession(id: string, previousToken?: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  const statements = [
    env.DB.prepare("DELETE FROM demo_sessions WHERE expires<=?").bind(now),
    env.DB.prepare("INSERT INTO demo_sessions (token_hash,account_id,expires) VALUES (?,?,?)")
      .bind(digest(token),id,now+SESSION_SECONDS*1000),
  ];
  if (previousToken && tokenPattern.test(previousToken)) {
    statements.push(env.DB.prepare("DELETE FROM demo_sessions WHERE token_hash=?").bind(digest(previousToken)));
  }
  await env.DB.batch(statements);
  return token;
}
