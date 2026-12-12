"use client";

import { useEffect, useState } from "react";
import Link from "@/components/PageLink";

type Result = {username?: string | null; error?: string};

export default function AccountForm() {
  const [mode,setMode]=useState<"login"|"signup">("login");
  const [username,setUsername]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const response=await fetch("/api/account",{cache:"no-store",signal:controller.signal});
        const data=(await response.json()) as Result;
        if (controller.signal.aborted) return;
        if (response.ok) setUsername(data.username ?? null);
        else setError(data.error || "Couldn’t check your session.");
      } catch {
        if (!controller.signal.aborted) setError("Couldn’t check your session.");
      } finally {
        if (!controller.signal.aborted) setReady(true);
      }
    }
    void load();
    return ()=>controller.abort();
  },[]);

  async function handle(action:"login"|"signup"|"logout",form?: HTMLFormElement) {
    if (busy) return;
    setBusy(true);
    setError("");
    const data = form ? new FormData(form) : undefined;
    try {
      const response=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},
        body: JSON.stringify({action,username:data?.get("username"),password:data?.get("password")})});
      const result = (await response.json()) as Result;
      if (!response.ok) {setError(result.error || "Could not complete this request.");return;}
      form?.reset();
      setUsername(result.username ?? null);
    } catch {setError("Couldn’t reach MaujiTrip. Try again.");}
    finally {setBusy(false);}
  }

  const title = !ready ? "Your demo account" : username ? `You’re signed in as ${username}` : mode === "signup" ? "Create a demo account" : "Log in to MaujiTrip";
  const field="w-full rounded-lg border border-[#91a39a] bg-white p-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a63c26]";
  const primary="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#123a35] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#245448] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2";
  return (
    <section className="rounded-2xl border border-[#dedfd5] bg-[#fffdfa] p-5 text-[#133b37] sm:p-9" aria-labelledby="account-title">
      <p className="text-xs font-semibold uppercase tracking-[.15em] text-[#52645d]">MaujiTrip demo</p>
      <h1 id="account-title" className="mt-3 break-words font-serif text-4xl tracking-tight">{title}</h1>
      {!ready ? <p className="mt-4" role="status">Checking your account…</p> : username ? (
        <>
          <p className="mt-3 text-[#465950]">Trips and preferences you save while signed in belong to this demo account.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/planner" className={primary}>Open planner</a>
            <a href="/planner/saved" className="inline-flex min-h-11 items-center px-2 underline">Saved trips</a>
            <button type="button" className="inline-flex min-h-11 items-center px-2 underline disabled:opacity-50" disabled={busy} onClick={()=>void handle("logout")}>{busy?"Signing out…":"Sign out"}</button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-[#465950]">Save demo itineraries and reopen them later. Use a password you don’t use elsewhere.</p>
          <div className="mt-6 flex gap-3" aria-label="Account options">
            <button type="button" onClick={()=>{setError("");setMode("login");}} aria-pressed={mode==="login"} disabled={busy} className="min-h-11 rounded-lg border border-[#dedfd5] px-4 text-sm font-semibold aria-pressed:bg-[#e3ebe1]">Log in</button>
            <button type="button" onClick={()=>{setError("");setMode("signup");}} aria-pressed={mode==="signup"} disabled={busy} className="min-h-11 rounded-lg border border-[#dedfd5] px-4 text-sm font-semibold aria-pressed:bg-[#e3ebe1]">Sign up</button>
          </div>
          <form key={mode} className="mt-5 space-y-4" onSubmit={event=>{event.preventDefault();void handle(mode,event.currentTarget);}}>
            <div>
              <label className="mb-1 block font-semibold" htmlFor="username">Username</label>
              <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={24} pattern={"[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,23}"} className={field}/>
              <p className="mt-1 text-sm text-[#52645d]">3–24 characters: letters, numbers, dots, hyphens or underscores.</p>
            </div>
            <div>
              <label className="mb-1 block font-semibold" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} required minLength={8} maxLength={128} className={field}/>
              <p className="mt-1 text-sm text-[#52645d]">At least 8 characters.</p>
            </div>
            <button type="submit" className={primary} disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":"Log in"}</button>
          </form>
          <Link href="/planner" className="mt-5 inline-block text-sm underline">Use planner without an account</Link>
        </>
      )}
      {error&&<p role="alert" className="mt-4 rounded-lg border border-[#e4b5aa] bg-[#fff4f1] p-3 text-sm text-[#7c2f21]">{error}</p>}
    </section>
  );
}
