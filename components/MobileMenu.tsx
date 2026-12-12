"use client";

import Link from "@/components/PageLink";
import { MapPinned } from "lucide-react";
import type { Ref } from "react";
import Wordmark from "./Wordmark";

const primary = [
  ["Home", "/"],
  ["Destinations", "/holidays"],
  ["Experiences", "/activities"],
  ["About", "/about"],
  ["Contact", "/contact"],
] as const;
const secondary = [
  ["Flights", "/flights"],
  ["Hotels", "/hotels"],
  ["Buses", "/bus"],
  ["Guides", "/blog"],
  ["Account", "/account"],
] as const;

// One native modal for every breakpoint; Escape, outside inertness and focus are native.
export default function MobileMenu({ ref, path, onClose }: {
  ref: Ref<HTMLDialogElement>;
  path: string;
  onClose: () => void;
}) {
  return (
    <dialog id="mobile-menu" ref={ref} aria-label="Main menu" onClose={onClose}
      className="v-menu" onClick={event => {
        // Close before a full-page link leaves; Back should restore the page, not the overlay.
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey && event.target instanceof Element &&
              event.target.closest("a[href]")) event.currentTarget.close();
      }}>
      <div className="v-menu-scenery" aria-hidden="true" />
      <div className="v-menu-scroll">
        <form method="dialog" className="v-headbar">
          <Wordmark />
          <button type="submit" autoFocus className="v-menu-toggle v-menu-close" aria-label="Close menu">
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </form>
        <div className="v-menu-content">
          <p>Where to next?</p>
          <nav aria-label="Main navigation" className="v-menu-primary">
            {primary.map(([label, href]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <Link href="/planner" className="v-pill v-menu-action">
            Plan my trip <span><MapPinned size={18} aria-hidden="true" /></span>
          </Link>
          <nav aria-label="Travel tools" className="v-menu-tools">
            {secondary.map(([label, href]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
        </div>
      </div>
    </dialog>
  );
}
