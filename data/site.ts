export interface Offer {
  id: number;
  badge: string;
  heading: string;
  subtext: string;
  image: string;
  tab: "flight" | "hotel" | "bus" | "holiday";
}

export const offers: Offer[] = [
  {
    id: 1,
    badge: "Flight Offer",
    heading: "0 Convenience Fee",
    subtext: "On Online Flight Bookings",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/b2f02765-2dd2-4b4e-b8c9-3b55c282bfd5.webp",
    tab: "flight",
  },
  {
    id: 2,
    badge: "Luxury Stay",
    heading: "Discounted Deals",
    subtext: "For Three Heavens Resort Corbett",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/6ffd0cdb-5ad6-4b57-95bc-2471720cbe9a.webp",
    tab: "hotel",
  },
  {
    id: 3,
    badge: "Holiday Sale",
    heading: "Flat 25% OFF",
    subtext: "On Family Holiday Packages",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/389cc51d-d1c0-4489-a7b7-3802277c255b.webp",
    tab: "holiday",
  },
  {
    id: 4,
    badge: "Hotel Deals",
    heading: "Save Up To \u20B9500",
    subtext: "On Hotel Bookings",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/2c85333f-6f58-4154-ada1-d127d9dd8522.webp",
    tab: "hotel",
  },
  {
    id: 5,
    badge: "Domestic",
    heading: "Instant \u20B9750 Cashback",
    subtext: "On Domestic Flights",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/78767834-27d1-4c6d-ba02-10e7c098f7bd.webp",
    tab: "flight",
  },
  {
    id: 6,
    badge: "Bus Offer",
    heading: "Flat 15% OFF",
    subtext: "On AC Sleeper & Volvo Buses",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/homepage/offers/b2f02765-2dd2-4b4e-b8c9-3b55c282bfd5.webp",
    tab: "bus",
  },
];

export interface Route {
  id: number;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  price: number;
  image: string;
}

export const topRoutes: Route[] = [
  {
    id: 1,
    from: "Delhi",
    fromCode: "DEL",
    to: "Mumbai",
    toCode: "BOM",
    price: 4299,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/40c4d31f-e0bb-47c9-b24d-18c5ac97d315.webp",
  },
  {
    id: 2,
    from: "Mumbai",
    fromCode: "BOM",
    to: "Delhi",
    toCode: "DEL",
    price: 4499,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/b063577d-1ed6-428d-971e-57ca29567910.webp",
  },
  {
    id: 3,
    from: "Delhi",
    fromCode: "DEL",
    to: "Bengaluru",
    toCode: "BLR",
    price: 4899,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/917f7ddf-e994-454f-8b13-8e0dda8ba326.webp",
  },
  {
    id: 4,
    from: "Delhi",
    fromCode: "DEL",
    to: "Goa",
    toCode: "GOI",
    price: 5299,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/3f8a7e41-58a0-45fa-beb3-f36484e4c1db.webp",
  },
  {
    id: 6,
    from: "Delhi",
    fromCode: "DEL",
    to: "Dubai",
    toCode: "DXB",
    price: 14999,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/0a6b62f0-13f0-4a0e-bd79-bb415f063c12.webp",
  },
  {
    id: 5,
    from: "Mumbai",
    fromCode: "BOM",
    to: "Goa",
    toCode: "GOI",
    price: 2999,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/e3537004-b02d-4914-a984-e75ac2578f6a.webp",
  },
  {
    id: 7,
    from: "Bengaluru",
    fromCode: "BLR",
    to: "Delhi",
    toCode: "DEL",
    price: 4799,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/6cea515d-29d1-4ae4-8a0c-417253e05fb7.webp",
  },
  {
    id: 10,
    from: "Hyderabad",
    fromCode: "HYD",
    to: "Mumbai",
    toCode: "BOM",
    price: 3799,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/fbc866be-f9cc-44b5-8cfb-1f0259641584.webp",
  },
  {
    id: 9,
    from: "Kolkata",
    fromCode: "CCU",
    to: "Delhi",
    toCode: "DEL",
    price: 4999,
    image:
      "https://unbrandonline.com/maujitrip/storage/homepage/routes/fef99ded-519f-4742-ad50-7ccf47e8de48.webp",
  },
];

export interface Category {
  id: number;
  title: string;
  description: string;
  image: string;
  packagesCount: number;
  startingPrice: number | null;
  href: string;
}

export const categories: Category[] = [
  {
    id: 1,
    title: "Honeymoon",
    description: "Private transfers, candlelight dinners and rooms with a view.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/4ed0e1dd-f5b1-40e4-9076-00536b7c85b9.webp",
    packagesCount: 3,
    startingPrice: 12500,
    href: "/holidays/themes/honeymoon",
  },
  {
    id: 2,
    title: "Family",
    description: "Easy pace, kid-friendly stays and sightseeing everyone can manage.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/dbc0e793-052a-4f8b-af48-79495b1a2030.webp",
    packagesCount: 2,
    startingPrice: 14499,
    href: "/holidays/themes/family",
  },
  {
    id: 3,
    title: "Adventure",
    description: "Trekking, rafting, paragliding and everything in between.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/0a5695e1-a3f5-4dcd-a484-987b847e348b.webp",
    packagesCount: 3,
    startingPrice: 7500,
    href: "/holidays/themes/adventure",
  },
  {
    id: 4,
    title: "Beach",
    description: "Sand, sea and very little else on the schedule.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/0b7d5614-921b-492a-8b73-093f83063980.webp",
    packagesCount: 4,
    startingPrice: 9999,
    href: "/holidays/themes/beach",
  },
  {
    id: 5,
    title: "Pilgrimage",
    description: "Temple circuits and spiritual journeys.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/24cd983a-c746-4a7e-98ee-a8953ea66b33.webp",
    packagesCount: 5,
    startingPrice: 8999,
    href: "/holidays/themes/pilgrimage",
  },
  {
    id: 6,
    title: "Group Departure",
    description: "Fixed dates, shared coach, better rates.",
    image:
      "https://unbrandonline.com/maujitrip/public/storage/holidays/categories/07e6d603-0743-4a09-b5aa-5589bf6b2e86.webp",
    packagesCount: 1,
    startingPrice: 22500,
    href: "/holidays/themes/group-departure",
  },
];

export interface Destination {
  id: number;
  name: string;
  label: string;
  image: string;
  domestic: boolean;
}

const IMG = "https://unbrandonline.com/maujitrip/public/storage/holidays/destinations";

export const destinations: Destination[] = [
  { id: 28, name: "Himachal", label: "Himachal Tour Packages", image: `${IMG}/1714031220_himachal-tour-packages.jpeg`, domestic: true },
  { id: 27, name: "Uttarakhand", label: "Uttarakhand Tour Packages", image: `${IMG}/1714031100_uttarakhand-tour-packages.jpeg`, domestic: true },
  { id: 29, name: "Leh Ladakh", label: "Leh Ladakh Tour Packages", image: `${IMG}/1714031400_leh-ladakh-tour-packages.jpeg`, domestic: true },
  { id: 15, name: "Varanasi", label: "Varanasi, Uttar Pradesh", image: `${IMG}/1733304300_varanasi_tour_package.png`, domestic: true },
  { id: 14, name: "Ayodhya", label: "Ayodhya Tour Packages", image: `${IMG}/1735815300_ayodhya_tour_packages.png`, domestic: true },
  { id: 30, name: "Odisha", label: "Odisha Tour Packages", image: `${IMG}/1720263480_book-for-odisha-golden-triangle-tour-packages-as-tourists.jpg`, domestic: true },
  { id: 24, name: "Gujarat", label: "Gujarat Tour Packages", image: `${IMG}/1714029240_gujrattourpackages.jpg`, domestic: true },
  { id: 23, name: "North East", label: "North East Tour Packages", image: `${IMG}/1714028880_northeasttourpackage1.jpg`, domestic: true },
  { id: 19, name: "Kerala", label: "Kerala Tour Packages", image: `${IMG}/1709984820_image-17.png`, domestic: true },
  { id: 12, name: "Ooty", label: "Ooty Tour Packages", image: `${IMG}/1752216360_ooty_tour_packages_.png`, domestic: true },
  { id: 31, name: "Europe", label: "Europe Tour Packages, europe", image: `${IMG}/1720851540_europe_tour_packages.png`, domestic: false },
  { id: 26, name: "Singapore", label: "Singapore Tour Packages, asia", image: `${IMG}/1714030380_singapore-1.jpg`, domestic: false },
  { id: 25, name: "Thailand", label: "Thailand Tour Packages, asia", image: `${IMG}/1714029660_bangkok.jpg`, domestic: false },
  { id: 22, name: "Malaysia", label: "Malaysia Tour Package, asia", image: `${IMG}/1714028400_malaysia-kuala-lumpur.jpg`, domestic: false },
  { id: 21, name: "Maldives", label: "Maldives Tour Packages", image: `${IMG}/1714028160_maldives.jpg`, domestic: false },
  { id: 20, name: "Turkey", label: "Turkey Tour Packages, europe", image: `${IMG}/1714027440_turkey-tour.jpeg`, domestic: false },
  { id: 17, name: "Vietnam", label: "Vietnam Tour Packages, asia", image: `${IMG}/1727950920_vietnam_tour_packages.png`, domestic: false },
  { id: 13, name: "Japan", label: "Japan Tour Packages", image: `${IMG}/1738568160_japan_tour_packages.png`, domestic: false },
  { id: 32, name: "Almaty", label: "Almaty Tour Packages, asia", image: `${IMG}/1781347080_kazakhstan-holiday-packages-from-india.jpg`, domestic: false },
  { id: 16, name: "Maharashtra", label: "Maharashtra Tour Packages", image: `${IMG}/1733299320_untitled_design.png`, domestic: true },
];

export interface Faq {
  question: string;
  answer: string;
}

export const faqs: Faq[] = [
  {
    question: "How can I book flight tickets online through MaujiTrip?",
    answer:
      "Booking with MaujiTrip is simple — choose your trip type, enter your from and to cities, pick your travel dates and travellers, then hit Search Flights. Compare fares across airlines, pick the one you like and check out securely in minutes.",
  },
  {
    question: "Is MaujiTrip a safe website for online flight ticket booking?",
    answer:
      "Yes. All payments on MaujiTrip use encrypted payment gateways, and your personal and payment details stay fully protected throughout the booking process.",
  },
  {
    question: "Can I book both domestic and international flights on MaujiTrip?",
    answer:
      "Absolutely! MaujiTrip offers both domestic flight booking and international flight booking services. Whether you're flying within India or overseas, we've got the best options for you.",
  },
  {
    question: "Are there any deals for cheap flight ticket booking?",
    answer:
      "Yes, we provide exclusive discounts and deals for cheap flight ticket booking. Our platform compares prices from multiple airlines to help you find the lowest airfare available.",
  },
  {
    question: "How do I cancel a booking?",
    answer:
      "You can cancel eligible bookings from the My Trips section or by contacting our 24/7 support team. Refunds are processed to the original payment method as per the Cancellation & Refund Policy.",
  },
  {
    question: "Which payment methods can I use?",
    answer:
      "We accept all major credit and debit cards (Visa, Mastercard, Amex), net banking, UPI and popular wallets, so you can pay whichever way suits you best.",
  },
];

export const footerLinks: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "User Agreement", href: "/user-agreement" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Declaration", href: "/declaration" },
      { label: "Cancellation & Refund Policy", href: "/cancellation-refund" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "Blogs", href: "/blog" },
    ],
  },
];
