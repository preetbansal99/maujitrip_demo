import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./travel.css";
import "./premium-foundation.css";

export const viewport: Viewport = {
  themeColor: "#023341",
};

export const metadata: Metadata = {
  title: "MaujiTrip Demo | Travel Catalogue & Trip Planner",
  description:
    "Browse published MaujiTrip travel listings and plan a sample itinerary. Live availability, reservations, and payments are not connected.",
  icons: {
    icon: "/images/favicon.jpg",
    apple: "/images/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col font-sans"><aside className="mauji-demo-notice">Demo · published listings and sample estimates. No live bookings or payments.</aside>
        {children}</body>
    </html>
  );
}
