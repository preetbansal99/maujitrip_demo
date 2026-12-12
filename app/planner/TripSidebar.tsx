import { useRef, useState } from "react";
import { ArrowUpRight, Bookmark, PanelLeft, Search, SlidersHorizontal, SquarePen, Trash2, UserRound, X } from "lucide-react";
import Link from "@/components/PageLink";
import type { Notebook } from "./chat-store";

interface Props {
  notebook: Notebook;
  mobile?: boolean;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onPreferences: () => void;
  saved: boolean;
}

export function TripSidebar({ notebook: { sessions, activeId }, mobile, onClose, onNew, onSelect, onDelete, onPreferences, saved }: Props) {
  const [filter, setFilter] = useState("");
  const [pending, setPending] = useState<string>();
  const confirm = useRef<HTMLDialogElement>(null);
  const needle = filter.trim().toLowerCase();
  const chats = sessions.filter(s => s.messages.length > 1 &&
    (!needle || s.title.toLowerCase().includes(needle) ||
      s.messages.slice(1).some(m => m.content.toLowerCase().includes(needle))));
  const selected = sessions.find(s => s.id === pending);

  function resetAnd(run: () => void) {
    setFilter("");
    run();
    if (mobile) onClose();
  }

  return (
    <aside className="planner-sidebar" aria-label="Trip chats">
      <div className="planner-brand">
        <Link href="/" aria-label="MaujiTrip demo home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/maujitrip-logo.png" alt="MaujiTrip" width="106" height="40" />
        </Link>
        <button type="button" className="planner-icon" onClick={onClose}
          aria-label={mobile ? "Close chats" : "Collapse sidebar"} title={mobile ? "Close chats" : "Collapse sidebar"}>
          {mobile ? <X size={19} /> : <PanelLeft size={18} />}
        </button>
      </div>
      <button type="button" className="planner-nav-item" onClick={() => resetAnd(onNew)}>
        <SquarePen size={18} aria-hidden="true" /> New chat
      </button>
      <label className="planner-nav-item planner-search">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search chats" placeholder="Search chats"
          value={filter} onChange={e => setFilter(e.target.value)} />
      </label>
      <Link href="/planner/saved" className="planner-nav-item"><Bookmark size={18} aria-hidden="true" /> Saved trips</Link>
      <button type="button" className="planner-nav-item" onClick={onPreferences}>
        <SlidersHorizontal size={18} aria-hidden="true" /> Travel preferences
      </button>

      <h2>{needle ? "Search results" : "Recent chats"}</h2>
      <div className="planner-history">
        {chats.length === 0 && <p>{needle ? "No matching chats" : "No chats yet"}</p>}
        {chats.map(s =>
          <div className="planner-row" key={s.id}>
            <button type="button" onClick={() => resetAnd(() => onSelect(s.id))} title={s.title}
              aria-current={activeId === s.id ? "true" : undefined}>{s.title}</button>
            <button type="button" aria-label="Delete chat" title="Delete chat"
              onClick={() => { setPending(s.id); confirm.current?.showModal(); }}>
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div className="planner-sidebar-bottom">
        <p>{saved ? "Chat history is saved in this browser." : "History is unavailable. Keep this tab open."}</p>
        <Link href="/account" className="planner-nav-item">
          <UserRound size={18} aria-hidden="true" /> My account <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <dialog className="planner-dialog planner-delete" aria-label="Delete this chat?" ref={confirm}
        onClick={e => { if (e.target === e.currentTarget) confirm.current?.close(); }}>
        <div>
          <h2>Delete this chat?</h2>
          <p>“{selected?.title}” will be removed from this browser. Saved itineraries won’t change.</p>
          <div>
            <button type="button" onClick={() => confirm.current?.close()}>Cancel</button>
            <button type="button" onClick={() => { confirm.current?.close(); if (pending) onDelete(pending); }}>
              Delete
            </button>
          </div>
        </div>
      </dialog>
    </aside>
  );
}
