const FEATURES = [
  {
    icon: "/images/1.svg",
    title: "Accredited Agent",
    desc: "Convenient flight and holiday bookings with verified partner rates",
  },
  {
    icon: "/images/2.svg",
    title: "Lowest Price Deals",
    desc: "Easy Cancellation · Transparent Package Pricing",
  },
  {
    icon: "/images/3.svg",
    title: "Discounted Deals",
    desc: "Worldwide Hotels · Curated Holiday Packages",
  },
  {
    icon: "/images/4.svg",
    title: "24/7 Customer Support",
    desc: "Dedicated Indian travel desk for all queries",
  },
];

export default function WhyChoose() {
  return (
    <section aria-labelledby="app-promo-heading" className="w-full bg-[#efeeeb] section-pad section-y">
      <div className="max-w-6xl mx-auto">
        <div className="w-full overflow-hidden rounded-3xl">
          <img
            alt="Download MaujiTrip app on iOS and Android"
            className="w-full max-w-[1100px] mx-auto h-auto object-contain block"
            loading="lazy"
            decoding="async"
            width={1501}
            height={393}
            src="/images/app-download.webp"
          />
        </div>
        <h2 id="app-promo-heading" className="sr-only">
          Why choose MaujiTrip
        </h2>
        <ul className="mt-8 md:mt-10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 list-none p-0">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex items-start gap-3 bg-white rounded-2xl p-4 border border-[#023341]/10">
              <img
                alt=""
                aria-hidden="true"
                className="w-11 h-11 object-contain shrink-0"
                loading="lazy"
                src={f.icon}
              />
              <div>
                <h3 className="text-base font-bold text-[#023341] leading-tight">
                  {f.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#4d4d4d]">
                  {f.desc}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
