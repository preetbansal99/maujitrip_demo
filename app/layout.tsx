import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./travel.css";
import "./premium-foundation.css";
import "./traveller-shell.css";
import "./journeys.css";

export const viewport: Viewport = {
  themeColor: "#faf9f6",
};

export const metadata: Metadata = {
  title: "MaujiTrip Studio | Explore Journeys & Plan a Trip",
  description:
    "Browse published MaujiTrip travel listings and plan a sample itinerary. Live availability, reservations, and payments are not connected.",
  icons: {
    icon: "/images/shell/mountain.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" data-skin="brand">
      <body id="page-top" className="min-h-full flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
