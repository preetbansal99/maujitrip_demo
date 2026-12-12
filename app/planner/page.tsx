"use client";

import { useEffect, useState } from "react";
import { PlannerConversation } from "./PlannerConversation";
import "./planner.css";
import "./planner-studio-layout.css";
import "./trip-reply.css";
import "./planner-studio-access.css";

// Browser history is not a source of identity. Resolve the first-party session
// in parallel with the composer; the server separately authorizes every turn.
async function historyScope(signal: AbortSignal) {
  const response = await fetch("/api/account", { cache: "no-store", signal, redirect: "error" });
  if (!response.ok) throw Error("Session unavailable");
  const { username } = await response.json() as { username?: unknown };
  if (username === null) return "";
  if (typeof username !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,23}$/.test(username))
    throw Error("Invalid session");
  const data = new TextEncoder().encode("maujitrip:planner:" + username);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export default function PlannerPage() {
  const [identity, setIdentity] = useState<{scope: string | null; revision: number; failed: boolean}>({
    scope: null, revision: 0, failed: false,
  });

  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timer = setTimeout(() => controller.abort(), 4000);
      void historyScope(controller.signal)
        .then(scope => {
          if (request !== controller || controller.signal.aborted) return;
          setIdentity(prev => ({
            scope, failed: false,
            revision: prev.revision + Number(prev.scope !== null && prev.scope !== scope),
          }));
        })
        .catch(() => {
          if (request !== controller) return;
          // A failed lookup must never fall through into another person's storage.
          setIdentity(prev => ({ scope: null, failed: true, revision: prev.revision + Number(prev.scope !== null) }));
        })
        .finally(() => clearTimeout(timer));
    }
    function onShow(event: PageTransitionEvent) { if (event.persisted) refresh(); }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", onShow);
    return () => {
      const current = request;
      request = undefined;
      current?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  return <PlannerConversation key={identity.revision} scope={identity.scope} storageUnavailable={identity.failed} />;
}
