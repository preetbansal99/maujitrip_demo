import { useRef, useState } from "react";
import { ArrowUpRight, ChevronRight, Globe2, Plus, Square, X } from "lucide-react";
import { sensitiveTripText } from "@/lib/ai/chat-privacy";
import { demoPackages } from "@/data/inventory";
import { INTERVIEW_CHIPS } from "@/lib/planner/engine";
import { PRIVACY_MESSAGE, type Offer } from "./chat-store";

const PROMPTS = [
  "Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000",
  "Plan 5 days in Manali for a couple",
  "Plan 7 days in Kerala for 4 people",
];
const STARTERS = [
  { label: "Goa", art: "beach" },
  { label: "Himachal", art: "adventure" },
  { label: "Varanasi", art: "pilgrimage" },
];

const SAMPLE_TRIPS = [
  { destination: "Goa", title: "Beaches and Old Goa", art: "beach" },
  { destination: "Himachal", title: "Shimla to Manali", art: "adventure" },
  { destination: "Varanasi", title: "Varanasi and Ayodhya", art: "pilgrimage" },
].flatMap(({ destination, title, art }) => {
  const pkg = demoPackages.find(p => p.destination === destination);
  return pkg ? [{ pkg, title, art }] : [];
});

interface Props {
  ready?: boolean;
  onEdit?: () => void;
  loading: boolean;
  starter: boolean;
  placeholder: string;
  starterDraft?: string;
  onSend: (text: string) => void;
  onStop: () => void;
  planToPrompt: (pkg: Offer) => string;
}

// Keep drafts out of localStorage and avoid re-rendering the transcript on each keystroke.
export function TripComposer({ ready = true, onEdit, loading, starter, placeholder, starterDraft = "", onSend, onStop, planToPrompt }: Props) {
  const [edited, setValue] = useState<string>();
  const value = edited ?? starterDraft;
  const [error, setError] = useState("");
  const tools = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const text = value.trim();
    if (!text || !ready || loading) return;
    if (sensitiveTripText(text)) {
      setError(PRIVACY_MESSAGE);
      field.current?.focus();
      return;
    }
    setError("");
    setValue("");
    if (field.current) {
      field.current.style.height = "";
      field.current.focus({ preventScroll: true });
    }
    onSend(text);
  }

  function choose(text: string) {
    if (!ready || loading) return;
    tools.current?.close();
    setError("");
    onSend(text);
  }

  return <>
    <form
      className="planner-form"
      onSubmit={e => { e.preventDefault(); submit(); }}
    >
      <button type="button" aria-label="Add trip details" title="Destinations and sample trips"
        aria-haspopup="dialog" disabled={!ready || loading}
        className="planner-icon planner-add" onClick={() => tools.current?.showModal()}>
        <Plus size={22} aria-hidden="true" />
      </button>
      <textarea
        ref={field}
        className="planner-input"
        aria-label="Describe your trip"
        aria-describedby={error ? "planner-input-error planner-data-use" : "planner-data-use"}
        aria-invalid={!!error}
        disabled={!ready}
        placeholder={ready ? placeholder : "Loading planner…"}
        rows={1}
        maxLength={4000}
        value={value}
        enterKeyHint="send"
        onChange={e => {
          const node = e.currentTarget;
          onEdit?.();
          setValue(node.value);
          setError("");
          node.style.height = "auto";
          node.style.height = node.scrollHeight + "px";
        }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape" && loading) onStop();
        }}
      />
      {loading ? (
        <button key="stop" type="button" className="planner-send" onClick={onStop}
          aria-label="Stop generating" title="Stop generating">
          <Square size={14} fill="currentColor" aria-hidden="true" />
        </button>
      ) : (
        <button key="send" type="submit" className="planner-send" aria-label="Send" aria-describedby="planner-data-use"
          disabled={!ready || !value.trim()} title="Send">
          <ArrowUpRight size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </form>
    <p className="planner-data-use" id="planner-data-use">APInex and its AI providers use recent messages from this chat to reply. Leave out personal details.</p>
    {error && <p role="alert" id="planner-input-error">{error}</p>}
    {starter && (
      <div className="planner-chips planner-starters" role="group" aria-label="Choose a destination">
        {STARTERS.map(({ label, art }) =>
          <button type="button" key={label} className="planner-chip" disabled={!ready}
            aria-describedby="planner-data-use" onClick={() => choose(label)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/images/trips/${art}.webp`} width={26} height={26} alt="" decoding="async" />{label}
          </button>
        )}
        <button type="button" className="planner-chip" aria-haspopup="dialog" disabled={!ready} onClick={() => tools.current?.showModal()}>
          <Globe2 size={16} aria-hidden="true"/>More places
        </button>
      </div>
    )}
    <dialog ref={tools} className="planner-dialog planner-ideas" aria-labelledby="trip-ideas-title" aria-describedby="trip-ideas-data-use"
      onClick={e => { if (e.target === e.currentTarget) tools.current?.close(); }}>
      <div>
        <div className="planner-tool-head">
          <h2 id="trip-ideas-title">Choose a trip</h2>
          <button type="button" className="planner-icon" aria-label="Close trip ideas" onClick={() => tools.current?.close()}>
            <X size={19} />
          </button>
        </div>
        <p id="trip-ideas-data-use">Choosing an option sends it and recent messages from this chat to APInex and its AI providers.</p>
        <div className="planner-chips">
          {INTERVIEW_CHIPS.destination.map(place =>
            <button type="button" className="planner-chip" key={place} onClick={() => choose(place)}>{place}</button>
          )}
        </div>
        <h3>Ready-made routes</h3>
        <p>Sample prices per person</p>
        <ul className="planner-index">
          {SAMPLE_TRIPS.map(({ pkg, title, art }) =>
            <li key={pkg.id}>
              <button type="button" className="planner-trip" onClick={() => choose(planToPrompt(pkg))}>
                {/* Static thumbnails use local WebP assets. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/trips/${art}.webp`} width={58} height={44} loading="lazy" decoding="async" alt="" />
                <span><strong>{title}</strong><small>{pkg.durationDays} days · {pkg.bestSeason}</small></span>
                <strong>₹{pkg.pricePerPerson.toLocaleString("en-IN")}</strong>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          )}
        </ul>
        <h3>Try a sample question</h3>
        {PROMPTS.map(prompt => <button className="planner-example" key={prompt} type="button" onClick={() => choose(prompt)}>
          {prompt}<ChevronRight size={16} aria-hidden="true" />
        </button>)}
      </div>
    </dialog>
  </>;
}
