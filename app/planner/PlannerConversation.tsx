"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowUpRight, Check, Copy, LoaderCircle, Menu, PanelLeft,
  RefreshCw, SquarePen, Volume2, VolumeX,
} from "lucide-react";
import Link from "@/components/PageLink";
import { useHydrated } from "@/lib/browser-defaults";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import {
  catalogueDraft, chatStorageKeys, EMPTY_NOTEBOOK, HISTORY_LIMIT, PRIVACY_MESSAGE, WELCOME,
  freshSession, readNotebook, replyText, requestReply, type ChatSession, type Offer, type ThreadMessage,
} from "./chat-store";
import { TravellerMemory } from "./TravellerMemory";
import { TripComposer } from "./TripComposer";
import { TripReply } from "./TripReply";
import { TripSidebar } from "./TripSidebar";

const scrollBehavior = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

function SuggestedReplies({ chips, send }: { chips: string[]; send: (text: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="planner-chips" role="group" aria-label="Suggested replies">
      {(expanded ? chips : chips.slice(0, 3)).map(chip => (
        <button className="planner-chip" key={chip} type="button" onClick={() => send(chip)}>{chip}</button>
      ))}
      {chips.length > 3 && (
        <button type="button" className="planner-chip" aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? "Show less" : "More options"}
        </button>
      )}
    </div>
  );
}

export function PlannerConversation({ scope = "", storageUnavailable = false }: {
  scope?: string | null;
  storageUnavailable?: boolean;
}) {
  const restored = useHydrated();
  const [loadedScope, setLoadedScope] = useState(scope);
  const [draft] = useState(() => typeof window !== "undefined" ? catalogueDraft(window.location?.search ?? "") : "");
  const [savedNotebook, setNotebook] = useState(() => {
    if (scope !== null) return readNotebook(scope || undefined);
    const blank = freshSession();
    return { sessions: [blank], activeId: blank.id };
  });
  const [composerRevision, setComposerRevision] = useState(0);
  // Keep a message sent while the account check was pending. Only a new
  // unsaved chat can be adopted here; switching users remounts this subtree.
  if (scope !== loadedScope && scope !== null) {
    const previous = readNotebook(scope || undefined);
    const pending = savedNotebook.sessions;
    // A catalogue link opens a new, unsent draft. Do not edit the previous trip,
    // silently submit, or evict the oldest chat just because the link was opened.
    const hasMessages = pending.some(chat => chat.messages.length > 1);
    setNotebook(hasMessages || draft
      ? {
          sessions: [...pending, ...previous.sessions.filter(chat => chat.messages.length > 1)].slice(0, HISTORY_LIMIT + Number(!hasMessages)),
          activeId: savedNotebook.activeId,
        }
      : previous);
    setLoadedScope(scope);
  }
  const notebook = restored ? savedNotebook : EMPTY_NOTEBOOK;
  const { sessions, activeId } = notebook;
  const current = sessions.find(chat => chat.id === activeId) ?? sessions[0];
  const { messages, plannerState, chips } = current;
  const [loading, setLoading] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [saved, setSaved] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const speechRef = useRef<AbortController | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const jumpButton = useRef<HTMLButtonElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const openScreen = messages.length === 1;
  const last = messages.at(-1);
  const starterDraft = restored && openScreen && !composerRevision ? draft : "";
  useEffect(() => {
    if (!draft || !restored || starterDraft) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("destination")) return;
    url.searchParams.delete("destination");
    window.history.replaceState(window.history.state, "", url);
  }, [draft, restored, starterDraft]);
  const lastUser = messages.findLastIndex(m => m.role === "user");
  const interrupted = !loading && last?.role === "user";

  useEffect(() => () => {
    abortRef.current?.abort();
    speechRef.current?.abort();
    if (speechRef.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  useEffect(() => {
    if (!restored || scope === null || loadedScope !== scope) return;
    const { chatKey, activeKey } = chatStorageKeys(scope || undefined);
    let success = true;
    try {
      localStorage.setItem(chatKey, JSON.stringify(notebook.sessions));
      localStorage.setItem(activeKey, notebook.activeId);
    } catch { success = false; }
    // Private browsing and quota errors should not block the conversation.
    const frame = requestAnimationFrame(() => setSaved(success));
    return () => cancelAnimationFrame(frame);
  }, [notebook, restored, scope, loadedScope]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 54rem)");
    const closeMobile = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener("change", closeMobile);
    // iOS shrinks the visual viewport, not 100dvh, for the software keyboard.
    const viewport = window.visualViewport;
    const fitKeyboard = () => {
      if (!viewport || !shell.current) return;
      if (viewport.scale === 1 && viewport.height < window.innerHeight - 80) {
        shell.current.style.height = viewport.height + "px";
        shell.current.style.top = viewport.offsetTop + "px";
      } else {
        shell.current.style.height = "";
        shell.current.style.top = "";
      }
    };
    viewport?.addEventListener("resize", fitKeyboard);
    viewport?.addEventListener("scroll", fitKeyboard);
    return () => {
      desktop.removeEventListener("change", closeMobile);
      viewport?.removeEventListener("resize", fitKeyboard);
      viewport?.removeEventListener("scroll", fitKeyboard);
    };
  }, []);

  useEffect(() => {
    const log = transcript.current;
    if (!log) return;
    function updateJump() {
      if (jumpButton.current && log) jumpButton.current.hidden = log.scrollHeight - log.clientHeight - log.scrollTop < 90;
    }
    // Anchor the new turn to the question rather than jumping past a long itinerary.
    const user = log.querySelector<HTMLElement>("[data-last-user]");
    if (user) {
      const gap = user.getBoundingClientRect().top - log.getBoundingClientRect().top;
      const top = log.scrollTop + gap - 18 + Math.max(0, user.offsetHeight - 112);
      log.scrollTo({ top, behavior: loading ? scrollBehavior() : "instant" });
    }
    updateJump();
    log.addEventListener("scroll", updateJump, { passive: true });
    const observer = new ResizeObserver(updateJump);
    observer.observe(log);
    if (log.firstElementChild) observer.observe(log.firstElementChild);
    return () => {
      observer.disconnect();
      log.removeEventListener("scroll", updateJump);
    };
  }, [messages, loading]);

  function stopListening() {
    speechRef.current?.abort();
    speechRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }

  function stopRequest() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }

  function leaveSession() {
    setComposerRevision(value => value + 1);
    stopListening();
    stopRequest();
    setFeedback("");
  }

  function switchSession(id: string) {
    if (id === activeId || !sessions.some(s => s.id === id)) return;
    leaveSession();
    setNotebook(prev => ({ ...prev, activeId: id }));
  }

  function newSession() {
    leaveSession();
    const chat = freshSession();
    // Do not fill history up with empty conversations. Evict an older trip
    // only after the user actually sends the next message.
    setNotebook({ sessions: [chat, ...sessions.filter(s => s.messages.length > 1)], activeId: chat.id });
  }

  function deleteSession(id: string) {
    if (activeId === id) leaveSession();
    const remaining = sessions.filter(s => s.id !== id);
    if (!remaining.length) remaining.push(freshSession());
    setNotebook({ sessions: remaining, activeId: activeId === id ? remaining[0].id : activeId });
  }

  function replaceChat(chat: ChatSession) {
    setNotebook(prev => ({ activeId: prev.activeId, sessions: [chat, ...prev.sessions.filter(s => s.id !== chat.id)].slice(0, HISTORY_LIMIT) }));
  }

  async function ask(chat: ChatSession) {
    if (abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;
    stopListening();
    setFeedback("");
    replaceChat(chat);
    setLoading(true);
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      // Only a deliberate Send (or Retry) requests ideas. The server checks
      // the session and eligibility; this flag does not confer access.
      const result = await requestReply(chat, controller.signal, { liveAi: true });
      if (abortRef.current === controller && !controller.signal.aborted) replaceChat(result);
    } catch {
      // Explicit Stop, switching and deleting a chat invalidate ownership of this request.
      if (abortRef.current !== controller) return;
      const reason = controller.signal.aborted ? "The planner took too long to reply." : "I couldn’t reach the trip planner.";
      const error: ThreadMessage = {
        id: "msg-error-" + crypto.randomUUID(), role: "assistant", content: reason, flaky: true,
      };
      replaceChat({ ...chat, messages: [...chat.messages, error] });
    } finally {
      window.clearTimeout(timer);
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;
    if (sensitiveTripText(clean)) { setFeedback(PRIVACY_MESSAGE); return; }
    const user: ThreadMessage = {
      id: "msg-user-" + crypto.randomUUID(), role: "user", content: clean, before: plannerState,
    };
    const title = lastUser < 0 || /^(?:hey|hello|hi|namaste)[!. ]*$/i.test(current.title)
      ? clean.replace(/\s+/g, " ").slice(0, 72) : current.title;
    void ask({ ...current, title, messages: [...messages, user], chips: [] });
  }

  function retry() {
    if (loading || lastUser < 0) return;
    const user = messages[lastUser];
    // Restore the pre-turn context. Retrying appends neither a duplicate question
    // nor the failed answer. Old notebooks predate checkpoints.
    void ask({
      ...current, messages: messages.slice(0, lastUser + 1),
      plannerState: user.before ?? current.plannerState, chips: [],
    });
  }

  async function copy(msg: ThreadMessage) {
    try {
      await navigator.clipboard.writeText(replyText(msg));
      setCopiedId(msg.id);
      setFeedback("");
      window.setTimeout(() => setCopiedId(id => id === msg.id ? null : id), 1600);
    } catch {
      setFeedback("Clipboard unavailable. Select the reply to copy it.");
    }
  }

  async function speak(msg: ThreadMessage) {
    stopListening();
    if (speakingId === msg.id) return;
    if (!("speechSynthesis" in window)) {
      setFeedback("Read aloud isn’t available in this browser.");
      return;
    }
    const controller = new AbortController();
    speechRef.current = controller;
    function finish(failed = false) {
      if (speechRef.current !== controller) return;
      speechRef.current = null;
      setSpeakingId(null);
      if (failed) setFeedback("Couldn’t read this reply aloud.");
    }
    try {
      setFeedback("");
      setSpeakingId(msg.id);
      const response = await fetch("/api/ai/tts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replyText(msg) }), signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const data = await response.json() as { speechText?: string; lang?: string };
      if (controller.signal.aborted) return;
      const utterance = new SpeechSynthesisUtterance(data.speechText || msg.content);
      utterance.lang = data.lang || "en-IN";
      utterance.onend = () => finish();
      utterance.onerror = () => finish(true);
      window.speechSynthesis.speak(utterance);
    } catch { finish(true); }
  }

  const planToPrompt = (pkg: Offer) =>
    `Plan ${pkg.durationDays} days in ${pkg.destination} for ${plannerState.pax || 2} adults`;
  const place = plannerState.pendingPlace || plannerState.ideaDestination || plannerState.destination;
  const placeholder = openScreen ? "Where would you like to go?" : plannerState.awaitingOrigin ? "Where are you leaving from?" :
    (plannerState.pendingPlace || plannerState.ideaDestination && !plannerState.destination || plannerState.phase === "guiding") ? "Ask a follow-up" : ({
      destination: "Where to?", days: "How many days?", pax: "How many travellers?",
      budgetInr: "Budget in ₹ or no cap", done: "Ask a follow-up",
    })[plannerState.currentSlot];
  const sidebarProps = {
    notebook, saved: saved && !storageUnavailable, onNew: newSession, onSelect: switchSession, onDelete: deleteSession,
    onPreferences: () => setMemoryOpen(true),
  };

  return (
    <div ref={shell} className={"mauji-planner planner-shell" + (collapsed ? " planner-collapsed" : "")}>
      {!collapsed && <div className="planner-rail">
        <TripSidebar {...sidebarProps} onClose={() => setCollapsed(true)} />
      </div>}
      <dialog className="planner-drawer" ref={drawer} aria-label="Recent chats"
        onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
        <TripSidebar {...sidebarProps} mobile onClose={() => drawer.current?.close()} />
      </dialog>

      <main className={"planner-main" + (openScreen ? " planner-start" : " planner-active")}>
        <nav className="planner-topbar" aria-label="Trip planner">
          <button type="button" className="planner-icon planner-mobile-action" aria-label="Open chats"
            aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
            <Menu size={21} />
          </button>
          {collapsed && <button type="button" className="planner-icon planner-desktop-action"
            aria-label="Expand sidebar" title="Expand sidebar" onClick={() => setCollapsed(false)}>
            <PanelLeft size={19} />
          </button>}
          <div className="planner-title">
            {openScreen ? <span>Trip planner</span> : <h1>{place || "Trip planner"}</h1>}
            <span className="planner-demo">Demo</span>
          </div>
          <Link className="planner-home" href="/"><ArrowLeft size={16} aria-hidden="true" /> MaujiTrip</Link>
          <button type="button" className="planner-icon planner-mobile-action" aria-label="New chat"
            title="New chat" onClick={newSession}><SquarePen size={19} /></button>
          {collapsed && <button type="button" className="planner-icon planner-desktop-action" aria-label="New chat"
            title="New chat" onClick={newSession}><SquarePen size={19} /></button>}
        </nav>
        {!openScreen && (
          <div className="planner-thread">
            <div className="planner-messages" ref={transcript} role="log" aria-label="Trip conversation" tabIndex={0}>
              <div className="planner-column">
                {messages.map((record, i) => {
                  if (record.id === WELCOME) return null;
                  if (record.role === "user") return (
                    <div key={record.id} data-role="user" data-last-user={i === lastUser ? "" : undefined}>
                      <p className="planner-bubble"><span className="sr-only">You: </span>{record.content}</p>
                    </div>
                  );
                  // Earlier versions offered "Plan it" before asking how long
                  // the trip was. Don't let an incompatible package overwrite
                  // that answer. Copy and Read aloud use the same visible card.
                  const msg = i < lastUser && record.packages?.length && plannerState.days
                    ? { ...record, packages: record.packages.filter(pkg =>
                        pkg.destination === plannerState.destination && pkg.durationDays === plannerState.days) }
                    : record;
                  return (
                    <article key={msg.id} data-role="assistant" aria-label="Trip planner reply">
                      <TripReply msg={msg} onSend={send} planToPrompt={planToPrompt} loading={loading} />
                      {msg.flaky ? i === messages.length - 1 && !loading &&
                        <button type="button" onClick={retry} className="planner-chip planner-retry">
                          <RefreshCw size={15} aria-hidden="true" /> Retry message
                        </button> :
                        <div className="planner-actions">
                          <button type="button" className="planner-icon" onClick={() => copy(msg)}
                            aria-label={copiedId === msg.id ? "Copied" : "Copy reply"} title="Copy reply">
                            {copiedId === msg.id ? <Check size={16} /> : <Copy size={16} />}
                          </button>
                          <button type="button" className="planner-icon" onClick={() => speak(msg)}
                            aria-label={speakingId === msg.id ? "Stop reading" : "Read reply aloud"}
                            title={speakingId === msg.id ? "Stop reading" : "Read reply aloud"}>
                            {speakingId === msg.id ? <VolumeX size={17} /> : <Volume2 size={17} />}
                          </button>
                          {i === messages.length - 1 && !loading && messages[lastUser]?.before &&
                            <button type="button" className="planner-icon" onClick={retry}
                              aria-label="Regenerate" title="Regenerate">
                              <RefreshCw size={15} />
                            </button>}
                        </div>}
                    </article>
                  );
                })}
                {loading && <p className="planner-status" role="status">
                  <LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" /> Planning your trip…
                </p>}
                {interrupted && <div className="planner-status">
                  <span>Reply interrupted.</span>
                  <button type="button" className="planner-chip" onClick={retry}>
                    <RefreshCw size={15} aria-hidden="true" /> Retry message
                  </button>
                </div>}
                {!loading && !interrupted && !last?.flaky && chips.length > 0 &&
                  <SuggestedReplies key={last?.id} chips={chips} send={send} />}
              </div>
            </div>
            <button type="button" className="planner-jump planner-icon" aria-label="Jump to latest"
              title="Jump to latest" ref={jumpButton} hidden onClick={() => {
                const log = transcript.current;
                if (log) log.scrollTo({ top: log.scrollHeight, behavior: scrollBehavior() });
              }}><ArrowDown size={18} /></button>
          </div>
        )}
        <section className="planner-column planner-composer" aria-label="Plan your trip">
          {openScreen && <h1>Plan your trip</h1>}
          {feedback && <p className="planner-feedback" role="status">{feedback}</p>}
          <TripComposer key={composerRevision} loading={loading} starter={openScreen} placeholder={placeholder} starterDraft={starterDraft}
            onSend={send} onStop={stopRequest} planToPrompt={planToPrompt} />
        </section>
        <p className="planner-disclaimer">Sample prices only. No live bookings or payments.{" "}
          <Link href="/holidays">Browse packages <ArrowUpRight size={12} aria-hidden="true" /></Link>
        </p>
      </main>
      {memoryOpen && <TravellerMemory open onClose={() => setMemoryOpen(false)} />}
    </div>
  );
}
