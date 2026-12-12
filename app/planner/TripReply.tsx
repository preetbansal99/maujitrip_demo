import React from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/PageLink";
import SavedTripButton from "@/components/SavedTripButton";
import { journeyPhoto } from "@/components/journeyData";
import { sourcePath, type Offer, type ThreadMessage } from "./chat-store";

interface ReplyProps {
  msg: ThreadMessage;
  onSend: (text: string) => void;
  loading: boolean;
  planToPrompt: (pkg: Offer) => string;
}

function inr(n: number) {
  return "₹" + n.toLocaleString("en-IN");
}

// The local formatter deliberately supports a small vocabulary. Never interpret
// HTML or provider text. Local history is editable, including URLs and labels.
const pagePath = /^\/(?:holidays|hotels|flights|bus|activities|planner)(?:\/[a-zA-Z0-9-]+)*$/;

function renderInlineTokens(line: string, allowLinks: boolean): React.ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link && allowLinks && pagePath.test(link[2])) return <Link key={index} href={link[2]}>{link[1]}</Link>;
    if (link && !allowLinks) return link[1];
    return part;
  });
}

function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());
}

function renderTable(lines: string[], key: number, allowLinks: boolean) {
  const headings = splitTableRow(lines[0]);
  return (
    <div key={key} className="trip-reply__table" tabIndex={0} role="region" aria-label="Trip comparison">
      <table>
        <thead><tr>{headings.map((heading, i) =>
          <th key={i} scope="col">{renderInlineTokens(heading, allowLinks)}</th>)}</tr></thead>
        <tbody>{lines.slice(2).map((row, r) =>
          <tr key={r}>{splitTableRow(row).map((cell, c) =>
            <td key={c}>{renderInlineTokens(cell, allowLinks)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

// Local replies frequently have a lead sentence, a list and a disclaimer with
// only single line breaks. Do not drop the disclaimer after a list or table.
function renderFormattedText(text: string, allowLinks = true) {
  const lines = text.trim().split(/\r?\n/).map(line => line.trim());
  const blocks: React.ReactNode[] = [];
  const bullet = /^[-*•]\s+/;
  const ordinal = /^\d+[.)]\s+/;
  const heading = /^#{1,3}\s+/;
  const tableStart = (i: number) => lines[i]?.startsWith("|") &&
    /^[\s:|-]+$/.test(lines[i + 1] ?? "") && lines[i + 1].includes("-");
  for (let i = 0; i < lines.length;) {
    const start = i;
    const line = lines[i++];
    if (!line) continue;
    if (tableStart(start)) {
      i++;
      while (lines[i]?.startsWith("|")) i++;
      blocks.push(renderTable(lines.slice(start, i), start, allowLinks));
    } else if (heading.test(line)) {
      blocks.push(<h3 key={start}>{renderInlineTokens(line.replace(heading, ""), allowLinks)}</h3>);
    } else if (bullet.test(line) || ordinal.test(line)) {
      const ordered = ordinal.test(line);
      const marker = ordered ? ordinal : bullet;
      while (i < lines.length && marker.test(lines[i])) i++;
      const items = lines.slice(start, i).map((item, j) =>
        <li key={j}>{renderInlineTokens(item.replace(marker, ""), allowLinks)}</li>);
      blocks.push(ordered ? <ol key={start} start={parseInt(line, 10)}>{items}</ol>
        : <ul key={start}>{items}</ul>);
    } else {
      while (lines[i] && !tableStart(i) && !heading.test(lines[i]) &&
        !bullet.test(lines[i]) && !ordinal.test(lines[i])) i++;
      blocks.push(<p key={start}>{lines.slice(start, i).map((item, j) =>
        <React.Fragment key={j}>{j > 0 && <br />}{renderInlineTokens(item, allowLinks)}</React.Fragment>)}</p>);
    }
  }
  return blocks;
}

type Day = { day: number; title?: string; summary: string; stayCity?: string };

// Unpriced routes are text, not TripPlans. Recognise the complete day sequence
// from buildOpenItinerary, including restored chats. Anything else stays prose;
// never guess a date, add a price, preselect a package or enable Save from text.
function readOutline(text: string) {
  const blocks = text.trim().split(/\r?\n\r?\n/);
  if (blocks.length !== 3 || !blocks[1].endsWith("not a package quote or a reservation.")) return null;
  const heading = /^\*\*((\d{1,2}) days in ([^*\n]{1,80})) for (\d{1,2} travellers?(?: \(friends\))?)\*\*$/.exec(blocks[0]);
  const rows = blocks[2].split(/\r?\n/);
  if (!heading || rows.length < 2 || rows.length > 21 || +heading[2] !== rows.length) return null;
  const days: Day[] = [];
  for (const [i, row] of rows.entries()) {
    const match = /^- \*\*Day (\d{1,2}):\*\* (.+)$/.exec(row);
    if (!match || +match[1] !== i + 1) return null;
    days.push({ day: i + 1, summary: match[2] });
  }
  return { title: heading[1], destination: heading[3], group: heading[4], note: blocks[1], days };
}

function RouteHeading({ destination, title, subtitle }: {
  destination: string; title: string; subtitle: string;
}) {
  const scene = journeyPhoto(destination);
  // The catalogue uses fallback landscapes for some places. Keep route
  // headings text-only rather than illustrating Thailand with a Goa photo.
  const exactScene = scene === "/images/journeys/" + destination.toLowerCase().replaceAll(" ", "") + ".webp";
  return (
    <div className="trip-reply__heading">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {/* Local Studio WebP, like the destination starters. No image proxy in this build. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {exactScene && <img src={scene} width={144} height={100} loading="lazy" decoding="async" alt="" />}
    </div>
  );
}

function Days({ days }: { days: Day[] }) {
  return (
    <ol aria-label="Day-by-day itinerary" className="planner-days" role="list">
      {days.map(item => (
        <li key={item.day}>
          <span className="trip-reply__day">Day {item.day}:</span>
          <div>
            {item.title && <strong>{item.title}</strong>}
            {item.stayCity && <span className="trip-reply__city">{item.stayCity}</span>}
            <p>{item.summary}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function PricedTrip({ plan }: { plan: NonNullable<ThreadMessage["plan"]> }) {
  return (
    <section className="planner-sheet" aria-label="Sample itinerary">
      <RouteHeading title={plan.title} destination={plan.destination} subtitle={
        plan.days + " days · " + plan.nights + (plan.nights === 1 ? " night" : " nights") +
        " · " + plan.pax + (plan.pax === 1 ? " traveller" : " travellers") + " (" + plan.travelStyle + ")"
      } />
      <dl className="trip-reply__facts">
        <div><dt>Estimated total</dt><dd><strong>{inr(plan.estimatedTotalInr)}</strong> · {inr(plan.perPersonInr)} per person</dd></div>
        <div><dt>Stay</dt><dd>{plan.hotelName}{plan.hotelPricePerNight > 0 && " · " + inr(plan.hotelPricePerNight) + "/night"}</dd></div>
        <div><dt>Transport</dt><dd>{plan.transportSummary}</dd></div>
      </dl>
      <Days days={plan.daysList} />
      <div className="trip-reply__save">
        <p>Demo itinerary · not a booking</p>
        <SavedTripButton plan={plan} />
      </div>
      {plan.packageSlug && (
        <div className="trip-reply__links">
          <Link href={"/holidays?destination=" + encodeURIComponent(plan.destination)}>
            See published packages <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/flights">Browse flight routes <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      )}
    </section>
  );
}

// The current turn's suggestion chip owns the budget correction. Keeping
// an extra button on every old estimate could undo a later change of trip.
function BudgetCheck({ budget, content }: {
  budget: NonNullable<ThreadMessage["feasibility"]>; content: string;
}) {
  const { minRequiredInr, budgetInr, reason } = budget;
  const hasEstimate = minRequiredInr > 0;
  return (
    <div className="planner-budget">
      <h3>{hasEstimate ? "Over your budget" : "No matching sample trip"}</h3>
      {content !== reason && <p>{reason}</p>}
      {hasEstimate && (
        <dl className="trip-reply__facts">
          <div><dt>Your budget</dt><dd>{inr(budgetInr)}</dd></div>
          <div><dt>Sample minimum</dt><dd>{inr(minRequiredInr)}</dd></div>
        </dl>
      )}
    </div>
  );
}

export function TripReply({ msg, onSend, loading, planToPrompt }: ReplyProps) {
  if (msg.source === "studio-live" || msg.source === "studio-apinex-v1" || msg.source === "studio-groq-v1") return (
    <div className="trip-reply">
      <div className="planner-response">{renderFormattedText(msg.content, false)}</div>
      <small className="planner-local-note">AI-generated trip advice · Verify before booking.</small>
    </div>
  );
  const liveText = msg.liveAi?.status === "live" ? msg.liveAi.text?.trim() : undefined;
  const sources = msg.sources?.filter(source => sourcePath.test(source.href)) ?? [];
  const handoff = sources.length === 1 && sources[0].href === "/contact";
  const limited = msg.liveAi?.status === "limited";
  const unavailable = msg.liveAi?.status === "unavailable" || msg.liveAi?.status === "unconfigured";
  const outline = liveText ? null : readOutline(msg.content);
  return (
    <div className="trip-reply">
      {outline ? (
        <section className="planner-sheet" aria-label="Suggested itinerary">
          <RouteHeading title={outline.title} destination={outline.destination} subtitle={outline.group} />
          <p className="trip-reply__note">{outline.note}</p>
          <Days days={outline.days} />
        </section>
      ) : liveText !== msg.content.trim() &&
        <div className="planner-response">{renderFormattedText(msg.content)}</div>}

      {sources.length > 0 && (
        <div className="planner-sources" role="group" aria-label={handoff ? "Contact options" : "Sources"}>
          {!handoff && <span>{sources.length === 1 ? "Source" : "Sources"}</span>}
          {sources.map((source, index) =>
            <Link key={source.href + index} href={source.href}>
              {source.label}<ArrowUpRight size={15} aria-hidden="true" />
            </Link>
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
      {!outline && msg.feasibility && !msg.feasibility.feasible && (
        <BudgetCheck budget={msg.feasibility} content={msg.content} />
      )}
      {!outline && msg.plan && <PricedTrip plan={msg.plan} />}
      {!outline && !!msg.packages?.length && (
        <ul className="trip-reply__matches" aria-label="Sample packages">
          {msg.packages.slice(0, 3).map(pkg => (
            <li key={pkg.id} className="planner-match">
              <div>
                <Link href={"/holidays?destination=" + encodeURIComponent(pkg.destination)}
                  title={"Browse published packages in " + pkg.destination}>{pkg.title}</Link>
                <p>{pkg.destination} · {pkg.durationDays}D/{pkg.durationNights}N · {pkg.hotelIncluded}</p>
              </div>
              <div className="trip-reply__rate">
                <span>{inr(pkg.pricePerPerson)}/person</span>
                <button type="button" disabled={loading} aria-describedby="planner-data-use" onClick={() => onSend(planToPrompt(pkg))}
                  aria-label={"Plan it: " + pkg.title}>Plan it</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!outline && !!msg.hotels?.length && (
        <section className="trip-reply__stays">
          <h3>Sample stays for this trip</h3>
          <ul>
            {msg.hotels.slice(0, 3).map(h => (
              <li key={h.id}>
                <div>
                  <strong>{h.name}</strong>
                  <p>{h.city} · {h.stars}-star · {h.mealPlan}</p>
                </div>
                <span>{inr(h.pricePerNight)}/night</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
