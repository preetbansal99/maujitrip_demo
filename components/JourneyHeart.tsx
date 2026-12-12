"use client";

import { Heart } from "lucide-react";
import { useSyncExternalStore } from "react";

// Public package slugs only. No accounts, quotes or traveller details in storage.
const storageKey = "mauji.shortlist.v1";
const notify = "mauji:shortlist";
let fallback = "[]";
let memoryOnly = false;

function subscribe(update: () => void) {
  window.addEventListener(notify, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(notify, update);
    window.removeEventListener("storage", update);
  };
}
function read() {
  if (memoryOnly) return fallback;
  try { return localStorage.getItem(storageKey) || "[]"; }
  catch { return fallback; }
}
function list(raw: string) {
  try {
    const values: unknown = JSON.parse(raw);
    if (Array.isArray(values)) return values.filter((value): value is string => typeof value === "string");
  } catch { /* A broken local value is equivalent to an empty shortlist. */ }
  return [];
}
export function useShortlist() {
  return list(useSyncExternalStore(subscribe, read, () => "[]"));
}
export default function JourneyHeart({slug, title}: {slug: string; title: string}) {
  const saved = useShortlist().includes(slug);
  const label = saved ? "Remove from favourites: " : "Save to favourites: ";
  return <button type="button" className="journey-heart" aria-label={label + title}
    title={saved ? "Remove from favourites" : "Save on this device"} aria-pressed={saved}
    onClick={() => {
      const next = new Set(list(read()));
      if (next.has(slug)) next.delete(slug); else next.add(slug);
      fallback = JSON.stringify([...next]);
      try { localStorage.setItem(storageKey, fallback); }
      catch { memoryOnly = true; }
      window.dispatchEvent(new Event(notify));
    }}>
    <Heart aria-hidden="true" size={17} strokeWidth={1.7} fill={saved ? "currentColor" : "none"} />
  </button>;
}
