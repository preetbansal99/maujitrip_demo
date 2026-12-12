import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "@/components/PageLink";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RemoveTripButton from "@/components/RemoveTripButton";
import { currentOwner } from "@/lib/server/owner";
import { listSnapshots } from "@/lib/server/d1";
import "../planner.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function SavedTrips() {
  const owner = await currentOwner();
  const trips = owner ? await listSnapshots(owner) : [];

  return (
    <div className="mauji-planner min-h-screen flex flex-col">
      <Header />
      <main className="planner-archive flex-1">
        <Link className="planner-action" href="/planner"><ArrowLeft size={16} aria-hidden="true" /> Back to planner</Link>
        <h1>My saved trips</h1>
        {!owner ? (
          <>
            <p>Log in to see the itineraries you saved and pick up where you left off.</p>
            <Link className="planner-send" href="/account">Log in or sign up <ArrowRight size={16} aria-hidden="true" /></Link>
          </>
        ) : trips.length === 0 ? (
          <>
            <p>No saved trips yet. Create an itinerary with a budget, then choose “Save trip.”</p>
            <Link className="planner-send" href="/planner">Plan a trip <ArrowRight size={16} aria-hidden="true" /></Link>
          </>
        ) : (
          <>
            <p>These plans are private to your demo account. No reservations have been made.</p>
            <ul>
              {trips.map((trip) => (
                <li key={trip.id}>
                  <Link href={"/planner/" + trip.id}>{trip.title}</Link>
                  <time dateTime={trip.createdAt}>{trip.createdAt.slice(0, 10)}</time>
                  <RemoveTripButton id={trip.id} />
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
