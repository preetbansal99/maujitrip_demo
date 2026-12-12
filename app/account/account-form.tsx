"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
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
      if (action === "logout") setMode("login");
    } catch {setError("Couldn’t reach MaujiTrip. Try again.");}
    finally {setBusy(false);}
  }

  const creating = mode === "signup";
  const title = !ready ? "Your account" : username ? "Your trips" : creating ? "Create an account" : "Welcome back";
  return (
    <section className="voy-account-form" aria-labelledby="account-title">
      <h1 id="account-title">{title}</h1>
      {!ready ? <p role="status">Checking your account…</p> : username ? (
        <>
          <p role="status">Signed in as <strong>{username}</strong>. Your saved trips are private to this account.</p>
          <div className="voy-account-links">
            <Link href="/planner/saved" className="voy-account-primary">Saved trips <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link href="/planner">Open planner</Link>
            <button type="button" disabled={busy} onClick={()=>void handle("logout")}>{busy?"Signing out…":"Sign out"}</button>
          </div>
        </>
      ) : (
        <>
          <p>Save itineraries and travel preferences. This is a demo, so use a unique password.</p>
          <div className="voy-account-modes" role="group" aria-label="Account options">
            <button type="button" onClick={()=>{setError("");setMode("login");}} aria-pressed={!creating} disabled={busy}>Log in</button>
            <button type="button" onClick={()=>{setError("");setMode("signup");}} aria-pressed={creating} disabled={busy}>Sign up</button>
          </div>
          <form key={mode} onSubmit={event=>{event.preventDefault();void handle(mode,event.currentTarget);}}>
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={24} pattern={"[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,23}"} aria-describedby={creating ? "username-rules" : undefined} title="Start with a letter or number. Use 3–24 letters, numbers, dots, hyphens or underscores."/>
            {creating && <small id="username-rules">Start with a letter or number. Use 3–24 letters, numbers, dots, hyphens or underscores.</small>}
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete={creating?"new-password":"current-password"} required minLength={8} maxLength={128} aria-describedby={creating ? "password-rules" : undefined}/>
            {creating && <small id="password-rules">8–128 characters.</small>}
            <button type="submit" className="voy-account-primary" disabled={busy}>
              {busy?"Please wait…":creating?"Create account":"Log in"} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
          <Link href="/planner" className="voy-account-guest">Plan a trip without an account</Link>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
