import React, { useState, useEffect, useRef } from "react";
import Link from "@/components/PageLink";
import { X } from "lucide-react";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import { PRIVACY_MESSAGE } from "./chat-store";

export function TravellerMemory({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [memoryText, setMemoryText] = useState("");
  const [memoryNoteInput, setMemoryNoteInput] = useState("");
  const [memorySavedBanner, setMemorySavedBanner] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [signedOut, setSignedOut] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    panel.showModal();
    return () => panel.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let current=true;
    fetch("/api/ai/memory",{cache:"no-store"}).then(async r=>{
      if(r.status===401) {if(current){setSignedOut(true);setMemoryText(""); setMemoryError("");}return;}
      if(!r.ok)throw Error();const data=(await r.json()) as {memory?: string};
      if(current){setSignedOut(false);setMemoryText(data.memory || ""); setMemoryError("");}
    }).catch(()=>{if(current)setMemoryError("Could not load travel preferences.");});
    return ()=>{current=false;};
  },[open]);

  async function handleSaveMemoryNote(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !memoryNoteInput.trim()) return;
    if (sensitiveTripText(memoryNoteInput)) { setMemoryError(PRIVACY_MESSAGE); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ append: memoryNoteInput.trim() }),
      });
      if(res.status===401){setSignedOut(true);setMemoryText("");return}
      const data = (await res.json()) as { ok?: boolean; memory?: string };
      if (data.ok && data.memory) {
        setMemoryError("");
        setMemoryText(data.memory);
        setMemoryNoteInput("");
        setMemorySavedBanner(true);
        setTimeout(() => setMemorySavedBanner(false), 3000);
      } else setMemoryError("Could not save. Use a short nonpersonal travel preference.");
    } catch {setMemoryError("Could not save this preference.");} finally {setSaving(false);}
  }

  if (!open) return null;
  return (
    <dialog ref={dialog} aria-label="Travel preferences" className="planner-dialog"
      onCancel={onClose}
      onClick={e=>{ if(e.target===e.currentTarget)onClose() }}>
      <div className="relative p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[color:var(--plan-ink)]">Travel preferences</h2>
          <button
            type="button"
            aria-label="Close memory"
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-500 hover:bg-[var(--plan-paper)] cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>
        {signedOut === null ? (
          !memoryError && <p role="status" className="my-3">Loading your preferences…</p>
        ) : signedOut ? (
          <p className="my-3"><Link className="font-semibold underline" href="/account">Log in or sign up</Link> to save travel preferences.</p>
        ) : <>
        <p className="mt-1 text-sm text-[color:var(--plan-muted)]">
          Save a note to your demo account, like “I prefer early flights.” Leave out personal and payment details.
        </p>
        <pre className="mt-3 rounded-xl bg-[var(--plan-paper)] p-3.5 text-sm text-[color:var(--plan-ink)] whitespace-pre-wrap font-sans">
          {memoryText || "No preferences saved yet."}
        </pre>
        <form onSubmit={handleSaveMemoryNote} className="mt-3 flex gap-2">
          <input
            type="text"
            value={memoryNoteInput}
            onChange={(e) => setMemoryNoteInput(e.target.value)}
            placeholder="Add a travel preference"
            aria-label="New travel preference"
            maxLength={200}
            className="flex-1 min-w-0 rounded-xl bg-[var(--plan-paper)]/60 px-3.5 py-2.5 text-[15px] outline-none placeholder:text-gray-500"
          />
          <button
            type="submit"
            disabled={saving || !memoryNoteInput.trim()}
            className="shrink-0 rounded-full bg-[var(--plan-ink)] px-4 py-2.5 text-[15px] font-bold text-white hover:bg-[#364245] cursor-pointer"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </form>
        </>}
        {memoryError && <p role="alert" className="text-red-700">{memoryError}</p>}
        {memorySavedBanner && (
          <p className="mt-2 text-sm font-semibold text-[color:var(--plan-ink)]">
            Preference saved to your account.
          </p>
        )}
      </div>
    </dialog>
  );
}
