import { cookies } from "next/headers";
import { badOrigin, json, readJson } from "@/lib/server/http";
import { SESSION_COOKIE, SESSION_SECONDS, allowedAttempt, clearSession, registerDemo, sessionProfile, startSession, validCredentials, verifyDemo } from "@/lib/server/demo-auth";

export const dynamic = "force-dynamic";

function cookie(response: Response, token: string, age: number) {
  response.headers.append("Set-Cookie", `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`);
  return response;
}

export async function GET() {
  try {
    const profile = await sessionProfile((await cookies()).get(SESSION_COOKIE)?.value);
    return json({ username: profile?.username ?? null });
  } catch {
    return json({error:"Demo accounts are temporarily unavailable."},503);
  }
}

export async function POST(req: Request) {
  if (badOrigin(req)) return json({error:"Open the form on MaujiTrip and try again."},403);
  const body = await readJson(req,2048);
  const action = body?.action;
  if (action !== "logout" && action !== "signup" && action !== "login") return json({error:"Choose log in or sign up."},400);
  try {
    const previous = (await cookies()).get(SESSION_COOKIE)?.value;
    if (action === "logout") {
      await clearSession(previous);
      return cookie(json({username:null}),"",0);
    }
    const credentials = validCredentials(body);
    if (!credentials) return json({error:"Use a 3–24 character username and an 8–128 character password."},400);
    const {username,password} = credentials;
    const registering = action === "signup";
    if (!await allowedAttempt(req.headers.get("cf-connecting-ip"),username,registering)) {
      const response = json({error:"Too many attempts. Try again in 15 minutes."},429);
      response.headers.set("Retry-After","900");
      return response;
    }
    const account = registering ? await registerDemo(username,password) : await verifyDemo(username,password);
    if (!account) return registering
      ? json({error:"That username is already taken. Try another."},409)
      : json({error:"The username or password didn’t match."},401);
    return cookie(json({username},registering ? 201 : 200),await startSession(account,previous),SESSION_SECONDS);
  } catch {
    return json({error:"Demo accounts are temporarily unavailable. Try again."},503);
  }
}
