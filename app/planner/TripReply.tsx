import React from "react";
import Link from "@/components/PageLink";
import SavedTripButton from "@/components/SavedTripButton";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { sourcePath, type Offer, type ThreadMessage } from "./chat-store";

function renderInlineTokens(line: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = line.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[color:var(--plan-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch && /^\/(?:holidays|hotels|flights|bus|activities|planner)(?:\/[a-zA-Z0-9-]+)*$/.test(linkMatch[2])) {
      return (
        <Link
          key={idx}
          href={linkMatch[2]}
          className="font-semibold text-[color:var(--plan-ink)] underline underline-offset-2 hover:underline"
        >
          {linkMatch[1]}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function isTableBlock(lines: string[]): boolean {
  if (lines.length < 2) return false;
  if (!lines[0].trim().startsWith("|")) return false;
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[1]) && lines[1].includes("-");
}

function splitTableRow(line: string): string[] {
  const cells = line.trim().split("|").map((c) => c.trim());
  if (cells.length && cells[0] === "") cells.shift();
  if (cells.length && cells[cells.length - 1] === "") cells.pop();
  return cells;
}

function renderTableBlock(lines: string[], key: string): React.ReactNode {
  const heads = splitTableRow(lines[0]);
  const rows = lines.slice(2).filter((l) => l.trim().startsWith("|")).map(splitTableRow);
  return (
    <div key={key} className="my-3 overflow-x-auto rounded-xl bg-white">
      <table className="w-full border-collapse text-left text-[15px]">
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th key={i} className="bg-[var(--plan-ink)]/[.07] px-3 py-2 font-bold text-[color:var(--plan-ink)]">
                {renderInlineTokens(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={r % 2 === 1 ? "bg-[var(--plan-paper)]/60" : undefined}>
              {row.map((cell, c) => (
                <td key={c} className="px-3 py-2 align-top text-[color:var(--plan-ink)]">
                  {renderInlineTokens(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderFormattedText(text: string): React.ReactNode {
  const paragraphs = (text || "").split(/\n\n+/);
  return paragraphs.map((para, pIdx) => {
    const lines = para.split("\n");
    if (isTableBlock(lines)) return renderTableBlock(lines, `t-${pIdx}`);
    const isList = lines.every((l) => l.trim().startsWith("- ") || l.trim().startsWith("* "));
    if (isList) {
      return (
        <ul key={pIdx} className="my-2 space-y-1.5 pl-4 list-disc">
          {lines.map((line, lIdx) => (
            <li key={lIdx} className="text-base leading-relaxed">
              {renderInlineTokens(line.replace(/^\s*[-*]\s+/, ""))}
            </li>
          ))}
        </ul>
      );
    }
    const isOrdered = lines.every((l) => /^\s*\d+[.)]\s+/.test(l));
    if (isOrdered) {
      return (
        <ol key={pIdx} className="my-2 space-y-1.5 pl-5 list-decimal">
          {lines.map((line, lIdx) => (
            <li key={lIdx} className="text-base leading-relaxed">
              {renderInlineTokens(line.replace(/^\s*\d+[.)]\s+/, ""))}
            </li>
          ))}
        </ol>
      );
    }
    const headingMatch = /^#{1,3}\s+(.*)$/.exec(lines[0].trim());
    if (headingMatch && lines.length === 1) {
      return (
        <p key={pIdx} className="my-2 text-base font-bold leading-relaxed text-[color:var(--plan-ink)]">
          {renderInlineTokens(headingMatch[1])}
        </p>
      );
    }
    return (
      <p key={pIdx} className="my-2 first:mt-0 last:mb-0 text-base leading-relaxed">
        {lines.map((line, lIdx) => (
          <React.Fragment key={lIdx}>
            {lIdx > 0 && <br />}
            {renderInlineTokens(line)}
          </React.Fragment>
        ))}
      </p>
    );
  });
}

function inr(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}


export function TripReply({ msg, onSend, loading, planToPrompt }: {
  msg: ThreadMessage;
  onSend: (text: string) => void;
  loading: boolean;
  planToPrompt: (pkg: Offer) => string;
}) {
  const liveText = msg.liveAi?.status === "live" ? msg.liveAi.text?.trim() : undefined;
  const sources = msg.sources?.filter(source => sourcePath.test(source.href)) ?? [];
  const handoff = sources.length === 1 && sources[0].href === "/contact";
  const limited = msg.liveAi?.status === "limited";
  const unavailable = msg.liveAi?.status === "unavailable" || msg.liveAi?.status === "unconfigured";
  return (
    <>
      {liveText !== msg.content.trim() &&
        <div className="planner-response">{renderFormattedText(msg.content)}</div>}
      {sources.length > 0 && (
        <div className="planner-sources" role="group" aria-label={handoff ? "Contact options" : "Sources"}>
          {!handoff && <span>{sources.length === 1 ? "Source" : "Sources"}</span>}
          {sources.map((source, index) =>
            <Link key={source.href + index} href={source.href}>{source.label}</Link>
          )}
        </div>
      )}
      {/* Provider text must never enter the local Markdown or link renderer. */}
      {liveText && (
        <div className="planner-live">
          <p className="planner-response">{liveText}</p>
          <small>AI suggestions · Check details before you travel.</small>
        </div>
      )}
      {(limited || unavailable) && (
        <p className="planner-local-note">
          {limited ? "AI tips have reached their limit. You can keep planning here."
            : "AI tips are unavailable right now. You can keep planning here."}
        </p>
      )}
      {/* In-thread attachments owned by this message */}
      {msg.feasibility && !msg.feasibility.feasible && (
        <div className="planner-budget mt-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={20} className="text-[color:var(--plan-ink)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-[color:var(--plan-ink)]">
                {msg.feasibility.minRequiredInr > 0 ? "Over your budget" : "No matching sample trip"}
              </p>
              {msg.content !== msg.feasibility.reason && <p className="mt-1 text-[15px] text-[color:var(--plan-ink)]">{msg.feasibility.reason}</p>}
              {msg.feasibility.minRequiredInr > 0 && <div className="mt-2.5 flex flex-wrap items-center gap-4 rounded-xl bg-[var(--plan-paper)] p-3 text-sm">
                <div>
                  <span className="block text-[color:var(--plan-muted)]">Your budget</span>
                  <strong className="text-base tabular-nums text-[color:var(--plan-ink)]">
                    {inr(msg.feasibility.budgetInr)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[color:var(--plan-muted)]">Minimum required</span>
                  <strong className="text-base tabular-nums text-[color:var(--plan-ink)]">
                    {inr(msg.feasibility.minRequiredInr)}
                  </strong>
                </div>
                <button
                  type="button" disabled={loading}
                  onClick={() =>
                    onSend(
                      `Plan ${msg.feasibility!.days} days in ${msg.feasibility!.destination} for ${msg.feasibility!.pax} people with budget ${inr(msg.feasibility!.minRequiredInr)}`
                    )
                  }
                  className="rounded-full bg-[var(--plan-ink)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#364245] cursor-pointer"
                >
                  Set budget to {inr(msg.feasibility.minRequiredInr)}
                </button>
              </div>}
            </div>
          </div>
        </div>
      )}

      {msg.plan && (
        <div className="planner-sheet mt-2.5 bg-white p-4">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--plan-ink)]">
            <CheckCircle2 size={15} />
            Demo itinerary · not a booking
          </span>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold leading-snug text-[color:var(--plan-ink)]">
                {msg.plan.title}
              </h3>
              <p className="text-sm text-[color:var(--plan-muted)] mt-0.5">
                {msg.plan.days} Days / {msg.plan.nights} Nights · {msg.plan.pax}{" "}
                {msg.plan.pax === 1 ? "Traveller" : "Travellers"} ({msg.plan.travelStyle})
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <span className="block text-[13px] text-[color:var(--plan-muted)]">Est. total</span>
              <strong className="font-display text-lg font-semibold tabular-nums text-[color:var(--plan-ink)]">
                {inr(msg.plan.estimatedTotalInr)}
              </strong>
              <span className="block text-[13px] font-semibold tabular-nums text-[color:var(--plan-ink)]">
                {inr(msg.plan.perPersonInr)}/person
              </span>
            </div>
          </div>
          <div className="mt-2.5 rounded-xl bg-[var(--plan-paper)] p-3 space-y-1 text-sm">
            <p>
              <strong className="text-[color:var(--plan-ink)]">Stay:</strong> {msg.plan.hotelName}
              {msg.plan.hotelPricePerNight>0 && " (" + inr(msg.plan.hotelPricePerNight) + "/night)"}
            </p>
            <p>
              <strong className="text-[color:var(--plan-ink)]">Transfers:</strong>{" "}
              {msg.plan.transportSummary}
            </p>
          </div>
          <ol className="planner-days mt-2.5">
            {msg.plan.daysList.map((day) => (
              <li key={day.day} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[color:var(--plan-ink)]">
                    Day {day.day}: {day.title}
                  </span>
                  <span className="text-[13px] font-semibold text-[color:var(--plan-ink)]">
                    {day.stayCity}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[color:var(--plan-ink)] leading-relaxed">
                  {day.summary}
                </p>
              </li>
            ))}
          </ol>
          <SavedTripButton plan={msg.plan} />
          {msg.plan.packageSlug && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/holidays?destination=${encodeURIComponent(msg.plan.destination)}`}
                className="flex-1 text-center rounded-full bg-[var(--plan-ink)] px-4 py-2.5 text-[15px] font-bold text-white hover:bg-[#364245] transition-colors"
              >
                See published packages
              </Link>
              <Link
                href="/flights"
                className="rounded-xl bg-[var(--plan-paper)] px-4 py-2.5 text-[15px] font-bold text-[color:var(--plan-ink)] hover:bg-[#364245] hover:text-white transition-colors"
              >
                Browse flight routes
              </Link>
            </div>
          )}
        </div>
      )}

      {msg.packages && msg.packages.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {msg.packages.slice(0, 3).map((pkg) => (
            <div
              key={pkg.id}
              className="planner-match bg-white p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <Link
                  href={`/holidays?destination=${encodeURIComponent(pkg.destination)}`}
                  title={`Browse published packages in ${pkg.destination}`}
                  className="font-display text-[15px] font-bold text-[color:var(--plan-ink)] hover:underline"
                >
                  {pkg.title}
                </Link>
                <p className="text-[13px] text-[color:var(--plan-muted)]">
                  {pkg.destination} · {pkg.durationDays}D/{pkg.durationNights}N ·{" "}
                  {pkg.hotelIncluded}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-display text-[15px] font-semibold tabular-nums text-[color:var(--plan-ink)]">
                  {inr(pkg.pricePerPerson)}/pp
                </span>
                <button
                  type="button" disabled={loading}
                  onClick={() => onSend(planToPrompt(pkg))}
                  className="rounded-full bg-[var(--plan-ink)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#364245] cursor-pointer"
                >
                  Plan it
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {msg.hotels && msg.hotels.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-bold text-[color:var(--plan-ink)]">Sample stays for this trip</p>
          <div className="mt-2 space-y-2">
            {msg.hotels.slice(0, 3).map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d9d9ce] py-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[color:var(--plan-ink)]">{h.name}</p>
                  <p className="text-[13px] text-[color:var(--plan-muted)]">
                    {h.city} · {h.stars}-Star · {h.mealPlan}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-[color:var(--plan-ink)]">
                  {inr(h.pricePerNight)}/night
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
