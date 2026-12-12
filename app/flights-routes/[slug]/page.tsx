import { notFound } from "next/navigation";
import type { Params } from "@/lib/server/catalog";
import Results from "../../flights/Results";
import { getRoutes, preferences } from "../../flights/flights";

export const dynamic = "force-dynamic";
export const metadata = { title: "Flight route | MaujiTrip Studio" };

export default async function RoutePage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Params>;
}) {
  const [{ slug }, query, catalogue] = await Promise.all([params, searchParams, getRoutes().catch(() => null)]);
  const clean = preferences(query);
  const route = catalogue?.routes.find(r => r.slug === (slug === "bangalore-to-delhi" ? "bengaluru-to-delhi" : slug));
  // Keep both historic corridor links, including Bangalore → Goa even though
  // that pair is absent from this edition. An unknown URL is not a route.
  const legacy = slug === "bangalore-to-delhi" || slug === "bangalore-to-goa";
  if (catalogue && !legacy && !route) notFound();
  if (!catalogue) return <Results params={clean} catalogue={null} />;
  const from = route?.fromCode || route?.origin || "BLR";
  const to = route?.toCode || route?.destination || (slug === "bangalore-to-goa" ? "GOI" : "DEL");
  return <Results params={{ ...clean, from, to }} catalogue={catalogue} corridor={{
    origin: legacy ? "Bangalore" : route!.origin,
    destination: route?.destination || (to === "GOI" ? "Goa" : "Delhi"),
  }} />;
}
