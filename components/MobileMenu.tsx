"use client";

import Link from "@/components/PageLink";
import { X } from "lucide-react";
import { useRef, type Ref } from "react";

const LINKS = [
  { label: "Demo account", href: "/account" },
  { label: "AI Trip Planner", href: "/planner" },
  { label: "Flight", href: "/flights" },
  { label: "Hotel", href: "/hotels" },
  { label: "Bus", href: "/bus" },
  { label: "Activities", href: "/activities" },
  { label: "Holiday Packages", href: "/holidays" },
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Blogs", href: "/blog" },
];

export default function MobileMenu({ ref, path, onClose }: {
  ref: Ref<HTMLDialogElement>;
  path: string;
  onClose: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const last = useRef<HTMLAnchorElement>(null);
  return (
    <dialog id="mobile-menu" ref={ref} aria-label="Menu" onClose={onClose} className="route-dialog"
      onKeyDown={event => {
        if (event.key !== "Tab" || event.target !== (event.shiftKey ? first : last).current) return;
        event.preventDefault();
        (event.shiftKey ? last : first).current?.focus();
      }}>
      {/* Native controls keep the drawer dismissible even on a slow connection. */}
      <form method="dialog" className="route-scrim" aria-hidden="true">
        <button type="submit" tabIndex={-1} aria-label="Dismiss menu" />
      </form>
      <div className="route-drawer">
        <form method="dialog" className="route-drawer-head">
          <img alt="MaujiTrip" src="/images/maujitrip-logo.png" width="108" height="41" />
          <button type="submit" ref={first} aria-label="Close menu" autoFocus>
            <X size={22} aria-hidden="true" />
          </button>
        </form>
        <nav aria-label="Mobile navigation">
          {LINKS.map(({label,href}) => (
            <Link key={label} href={href}
              aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
              onClick={event => event.currentTarget.closest("dialog")?.close()}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="route-drawer-actions">
          <Link href="/planner" className="route-action" onClick={event => event.currentTarget.closest("dialog")?.close()}>
            Plan a trip
          </Link>
          <Link href="/contact" ref={last} className="route-mark" onClick={event => event.currentTarget.closest("dialog")?.close()}>
            Need help?
          </Link>
        </div>
      </div>
    </dialog>
  );
}
