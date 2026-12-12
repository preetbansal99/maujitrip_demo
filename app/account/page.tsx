import type { Metadata } from "next";
import Header from "@/components/Header";
import AccountForm from "./account-form";

export const metadata: Metadata = {
  title: "Log in or sign up | MaujiTrip Demo",
  description: "Create a demo account to save your sample itineraries.",
};

export default function AccountPage() {
  return <><Header/><main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
    <AccountForm/>
  </main></>;
}
