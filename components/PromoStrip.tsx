import Link from "@/components/PageLink";
import { Bus, Hotel, Palmtree, Plane } from "lucide-react";

const TILES = [
  { label: "Flights", icon: <Plane size={28} strokeWidth={1.8} />, href: "/flights" },
  { label: "Hotels", icon: <Hotel size={28} strokeWidth={1.8} />, href: "/hotels" },
  { label: "Buses", icon: <Bus size={28} strokeWidth={1.8} />, href: "/bus" },
  { label: "Holiday", icon: <Palmtree size={28} strokeWidth={1.8} />, href: "/holidays" },
];

export default function PromoStrip() {
  return (
    <section aria-label="Promo and categories" className="section-pad">
      <div className="max-w-7xl mx-auto px-0 pt-4 pb-2">
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TILES.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className="flex flex-col items-center gap-2 rounded-2xl border-2 border-[#023341]/15 bg-white px-3 py-4 hover:border-[#023341] transition-colors"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#efeeeb] text-[#a83200]">
                {t.icon}
              </span>
              <span className="text-base font-semibold text-[#023341]">{t.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
