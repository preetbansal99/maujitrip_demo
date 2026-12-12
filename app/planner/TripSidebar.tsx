import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Bookmark, PanelLeft, Plus, Search, SlidersHorizontal, Trash2, UserRound, X } from "lucide-react";
import Link from "@/components/PageLink";
import Wordmark from "@/components/Wordmark";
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
  const id = useId();
  const confirm = useRef<HTMLDialogElement>(null);
  const history = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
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

  function navigate(event: KeyboardEvent, index: number) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (index === -1 && event.key === "Escape" && filter) {
      // First Escape clears the search. The next closes the native drawer.
      event.preventDefault();
      setFilter("");
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const next = index + (event.key === "ArrowDown" ? 1 : -1);
    const target = next === -1 ? search.current : history.current?.querySelectorAll<HTMLButtonElement>("[data-select-chat]")[next];
    if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  function deleteSelected() {
    confirm.current?.close();
    if (!selected) return;
    // Native dialogs return focus to their trigger, but this trigger is about to disappear.
    const index = chats.findIndex(c => c.id === selected.id);
    const rows = history.current?.querySelectorAll<HTMLButtonElement>("[data-select-chat]");
    (rows?.[index + 1] ?? rows?.[index - 1] ?? search.current)?.focus({ preventScroll: true });
    onDelete(selected.id);
  }

  return (
    <aside className="planner-sidebar" aria-label="Trip chats">
      <div className="planner-brand">
        <Wordmark plain />
        <button type="button" className="planner-icon" onClick={onClose}
          data-sidebar-toggle={mobile ? undefined : ""}
          aria-label={mobile ? "Close chats" : "Collapse sidebar"} title={mobile ? "Close chats" : "Collapse sidebar"}>
          {mobile ? <X size={19} aria-hidden="true" /> : <PanelLeft size={18} aria-hidden="true" />}
        </button>
      </div>
      <button type="button" className="planner-nav-item planner-new" onClick={() => resetAnd(onNew)}>
        <Plus size={18} aria-hidden="true" /> New chat
      </button>
      <Link href="/planner/saved" className="planner-nav-item"><Bookmark size={18} aria-hidden="true" /> Saved trips</Link>
      <button type="button" className="planner-nav-item" aria-haspopup="dialog" onClick={onPreferences}>
        <SlidersHorizontal size={18} aria-hidden="true" /> Travel preferences
      </button>

      <h2 id={id + "-heading"}>{needle ? "Search results" : "Recent chats"}</h2>
      <label className="planner-nav-item planner-search">
        <Search size={17} aria-hidden="true" />
        <input ref={search} type="search" aria-label="Search chats" placeholder="Search chats"
          autoComplete="off" aria-controls={id + "-history"} value={filter}
          onKeyDown={e => navigate(e, -1)} onChange={e => setFilter(e.target.value)} />
      </label>
      <p role="status" className={chats.length ? "sr-only" : "planner-history-empty"}>
        {chats.length ? (needle ? chats.length + (chats.length === 1 ? " matching chat" : " matching chats") : "")
          : needle ? "No matching chats" : "No chats yet"}
      </p>
      <ul className="planner-history" ref={history} id={id + "-history"} aria-labelledby={id + "-heading"}>
        {chats.map((s, index) => {
          const { days, pax } = s.plannerState;
          const details = [days && days + (days === 1 ? " day" : " days"), pax && pax + (pax === 1 ? " traveller" : " travellers")].filter(Boolean).join(" · ");
          const titleId = id + "-chat-" + index;
          return (
            <li className="planner-row" key={s.id}>
              <button type="button" data-select-chat="" onClick={() => resetAnd(() => onSelect(s.id))}
                title={s.title} onKeyDown={e => navigate(e, index)} aria-current={activeId === s.id ? "true" : undefined}>
                <span id={titleId}>{s.title || "Trip chat"}</span>
                {details && <small>{details}</small>}
              </button>
              <button type="button" aria-label="Delete chat" aria-describedby={titleId} title="Delete chat" aria-haspopup="dialog"
                onClick={() => { setPending(s.id); confirm.current?.showModal(); }}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="planner-sidebar-bottom">
        <p>{saved ? "History is saved in this browser. Others using it may see your chats." : "History is unavailable. Keep this tab open."}</p>
        <Link href="/account" className="planner-nav-item">
          <UserRound size={18} aria-hidden="true" /> My account <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <dialog className="planner-dialog planner-delete" aria-labelledby={id + "-question"} aria-describedby={id + "-warning"} ref={confirm}
        onClick={e => { if (e.target === e.currentTarget) confirm.current?.close(); }}>
        <div>
          <h2 id={id + "-question"}>Delete this chat?</h2>
          <p id={id + "-warning"}>“{selected?.title || "Trip chat"}” will be removed from this browser. Saved itineraries won’t change.</p>
          <div>
            <button type="button" onClick={() => confirm.current?.close()}>Cancel</button>
            <button type="button" onClick={deleteSelected}>Delete</button>
          </div>
        </div>
      </dialog>
    </aside>
  );
}
