import { useState, useEffect, useRef, type FormEvent } from "react";
import Link from "@/components/PageLink";
import { ArrowUpRight, X } from "lucide-react";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import { PRIVACY_MESSAGE } from "./chat-store";

export function TravellerMemory({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"loading" | "failed" | "guest" | "ready">("loading");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    panel.showModal();
    return () => panel.close();
  }, [open]);

  useEffect(() => {
    if (!open || status !== "loading") return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setStatus("failed");
    }, 8000);
    async function load() {
      try {
        const response = await fetch("/api/ai/memory", {
          cache: "no-store", signal: controller.signal, redirect: "error",
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) { setStatus("guest"); return; }
        if (!response.ok) throw Error();
        const data = await response.json() as { memory?: string };
        if (controller.signal.aborted) return;
        setNote(data.memory ?? "");
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("failed");
      } finally { clearTimeout(timer); }
    }
    void load();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, status]);

  function close() {
    // Close before React removes the node so the native dialog can restore focus,
    // including when preferences were opened from inside the mobile drawer.
    dialog.current?.close();
    onClose();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !draft.trim()) return;
    if (sensitiveTripText(draft)) { setError(PRIVACY_MESSAGE); return; }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "POST", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ append: draft.trim() }),
      });
      if (response.status === 401) {
        setStatus("guest");
        setNote("");
        setDraft("");
        return;
      }
      const data = await response.json() as { ok?: boolean; memory?: string };
      if (response.ok && data.ok && data.memory) {
        setNote(data.memory);
        setDraft("");
        setSaved(true);
      } else {
        setError(response.status === 409 ? "Your preference notes are full." :
          response.status === 400 ? "Use a short travel preference without personal details." : "Couldn’t save this preference.");
      }
    } catch { setError("Couldn’t save this preference."); }
    finally { setSaving(false); }
  }

  if (!open) return null;
  return (
    <dialog ref={dialog} aria-labelledby="preferences-heading" className="planner-dialog planner-preferences"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div>
        <header>
          <h2 id="preferences-heading">Travel preferences</h2>
          <button type="button" aria-label="Close travel preferences" onClick={close} className="planner-icon">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        {status === "loading" && <p role="status">Loading your preferences…</p>}
        {status === "failed" && <>
          <p role="alert">Couldn’t load your preferences. Your chat is still here.</p>
          <button className="planner-note-action" type="button" onClick={() => setStatus("loading")}>Try again</button>
        </>}
        {status === "guest" && <>
          <p>You can plan without an account. Log in to save preferences like “I prefer early flights.”</p>
          <div className="planner-note-choices">
            <button type="button" onClick={close}>Not now</button>
            <Link className="planner-note-action" href="/account">Log in or sign up <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
        </>}
        {status === "ready" && <>
          <p id="preference-tip">Save a note to your demo account. Leave out personal and payment details.</p>
          <p className="planner-note">{note || "No preferences saved yet."}</p>
          <form onSubmit={save}>
            <input type="text" value={draft} required autoComplete="off" readOnly={saving}
              onChange={event => { setDraft(event.target.value); setSaved(false); setError(""); }}
              placeholder="I prefer early flights" aria-label="New travel preference"
              aria-describedby={error ? "preference-tip preference-error" : "preference-tip"} maxLength={200} />
            <button type="submit" className="planner-note-action" disabled={saving || !draft.trim()}>
              {saving ? "Saving…" : "Save"}
            </button>
          </form>
          {error && <p id="preference-error" role="alert">{error}</p>}
          {saved && <p role="status">Preference saved to your account.</p>}
        </>}
      </div>
    </dialog>
  );
}
