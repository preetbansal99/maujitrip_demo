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
        <Link className="planner-action" href="/planner">← Back to planner</Link>
        <h1>My saved trips</h1>
        {!owner ? (
          <p><Link href="/account">Log in or sign up</Link> to see and save your itineraries.</p>
        ) : trips.length === 0 ? (
          <p>No saved trips yet. <Link href="/planner">Plan a trip</Link>, then choose “Save trip.”</p>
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
