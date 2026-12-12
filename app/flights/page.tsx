import type { Params } from "@/lib/server/catalog";
import Results from "./Results";

export const dynamic = "force-dynamic";
export const metadata = { title: "Flights | MaujiTrip Studio" };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <Results params={await searchParams} />;
}
