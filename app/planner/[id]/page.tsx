import { ArrowLeft } from "lucide-react";
import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { currentOwner } from "@/lib/server/owner";
import { getSnapshot } from "@/lib/server/d1";
import { validId } from "@/lib/planner/storage";
import "../planner.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export default async function SavedTrip({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, owner] = await Promise.all([params, currentOwner()]);
  const saved = owner && validId(id) ? await getSnapshot(owner, id) : null;
  if (!saved) notFound();
  const plan = saved.plan;
  return (
    <div className="mauji-planner min-h-screen flex flex-col">
      <Header />
      <main className="planner-record flex-1">
        <Link className="planner-action" href="/planner/saved"><ArrowLeft size={16} aria-hidden="true" /> My saved trips</Link>
        <h1>{plan.title}</h1>
        <p>{plan.destination} · {plan.days} days / {plan.nights} nights · {plan.pax} {plan.pax === 1 ? "traveller" : "travellers"}</p>
        <dl className="planner-facts">
          <div><dt>Estimated group total</dt><dd>{inr(plan.estimatedTotalInr)}</dd></div>
          <div><dt>Per person</dt><dd>{inr(plan.perPersonInr)}</dd></div>
          <div><dt>Your budget</dt><dd>{inr(plan.budgetInr)}</dd></div>
        </dl>
        <p className="planner-disclaimer">
          Saved on <time dateTime={saved.createdAt}>{saved.createdAt.slice(0, 10)}</time>. This is a sample itinerary, not a confirmed price or booking.
        </p>
        {plan.hotelName && <p><strong>Stay:</strong> {plan.hotelName}</p>}
        {plan.transportSummary && <p><strong>Transfers:</strong> {plan.transportSummary}</p>}
        <h2>Day by day</h2>
        <ol>
          {plan.daysList.map((day) => (
            <li key={day.day}>
              <span>Day {day.day}</span>
              <div><strong>{day.title}</strong><p>{day.summary}</p></div>
            </li>
          ))}
        </ol>
        <Link href="/planner" className="planner-send">Back to planner</Link>
      </main>
      <Footer />
    </div>
  );
}
