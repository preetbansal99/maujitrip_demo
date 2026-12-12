import type { Metadata } from "next";
import Header from "@/components/Header";
import AccountForm from "./account-form";
import "./account.css";

export const metadata: Metadata = {
  title: "Log in or sign up | MaujiTrip Demo",
  description: "Create a demo account to save your sample itineraries.",
};

export default function AccountPage() {
  return <>
    <Header />
    <main className="voy-account">
      <figure>
        {/* Local photo, decorative; the caption supplies the location. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/trips/heritage.webp" width="412" height="412" alt="" decoding="async" />
        <figcaption>Hawa Mahal, Jaipur</figcaption>
      </figure>
      <AccountForm />
    </main>
  </>;
}
