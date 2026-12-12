import type { Params } from "@/lib/server/catalog";
import Results from "./Results";
import "./hotels.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hotels and stays | MaujiTrip Studio" };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <Results params={await searchParams} />;
}
