"use client";

import { useEffect, useRef } from "react";
import Link from "@/components/PageLink";
import {usePathname} from "next/navigation";
import { ChevronDown, Menu, UserRound } from "lucide-react";
import "@/app/pixel-home.css";
import MobileMenu from "./MobileMenu";
import "./route-nav.css";

const NAV = [
  { label: "Flight", href: "/flights" },
  { label: "Hotel", href: "/hotels" },
  { label: "Bus", href: "/bus" },
  { label: "Activities", href: "/activities" },
  { label: "Holiday", href: "/holidays" },
];

const area=(slug:string)=>"/holidays/destinations/"+slug+"-tour-packages";
const menus = [
  {heading:"Trending",items:[["Kerala family trips",area("kerala")],["Northeast India",area("north-east")],["Manali honeymoons",area("manali")],["Ooty family holidays",area("ooty")],["Adventure trips","/holidays/themes/adventure"],["Ladakh trips",area("leh-ladakh")]]},
  {heading:"Seasonal",items:[["Hill stations",area("himachal")],["Beach escapes","/holidays/themes/beach"],["Winter in Manali",area("manali")],["Group departures","/holidays/themes/group-departure"],["All tour packages","/packages"]]},
  {heading:"Indian",items:[["Char Dham Yatra",area("chardham-yatra")],["Rajasthan",area("rajasthan")],["Kashmir",area("kashmir")],["Kerala backwaters",area("kerala")],["Andaman Islands",area("andaman")],["Varanasi","/holidays/destinations/varanasi-tour-package"]]},
  {heading:"International",items:[["Bali",area("bali")],["Thailand",area("thailand")],["Dubai city breaks",area("dubai")],["Singapore",area("singapore")],["Vietnam",area("vietnam")],["Sri Lanka",area("sri-lanka")]]}
];

export default function Header() {
  const path = usePathname();
  const tours = useRef<HTMLDetailsElement>(null);
  const openMenu = useRef<HTMLButtonElement>(null);
  const mobile = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeInactiveMenu = () => {
      if (desktop.matches) mobile.current?.close();
      else tours.current?.removeAttribute("open");
    };
    const dismiss = (event: PointerEvent) => {
      const node = tours.current;
      if (node?.open && !node.contains(event.target as Node)) node.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    desktop.addEventListener("change", closeInactiveMenu);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      desktop.removeEventListener("change", closeInactiveMenu);
    };
  }, []);

  return <>
    <header className="route-head">
      <div className="route-bar">
        <Link href="/" aria-label="MaujiTrip demo home" className="route-brand">
          <img alt="MaujiTrip" src="/images/maujitrip-logo.png" width="132" height="50" />
          <span>Demo</span>
        </Link>
        <nav aria-label="Main navigation" className="route-main">
          {NAV.map(({href, label}) =>
            <Link key={href} className="route-mark" href={href}
              aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
              {label}
            </Link>
          )}
          {/* Native disclosure: all tour links work even before React starts. */}
          <details ref={tours}
            onBlur={event => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                event.currentTarget.open = false;
              }
            }}
            onKeyDown={event => {
              if (event.key !== "Escape" || !event.currentTarget.open) return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus({preventScroll: true});
            }}>
            <summary className="route-mark" role="button" aria-controls="tour-menu">
              Tour Packages <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="route-destinations" id="tour-menu">
              {menus.map(section => <div key={section.heading}>
                <b>{section.heading}</b>
                {section.items.map(([label, href]) =>
                  <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                    onClick={() => tours.current?.removeAttribute("open")}>
                    {label}
                  </Link>
                )}
              </div>)}
            </div>
          </details>
        </nav>
        <div className="route-tools">
          <Link className="route-planner route-mark" href="/planner" aria-current={path === "/planner" ? "page" : undefined}>AI Trip Planner</Link>
          <Link className="route-help route-mark" href="/contact" aria-current={path === "/contact" ? "page" : undefined}>Help</Link>
          <Link href="/account" aria-label="Demo account" className="route-action">
            <UserRound size={16} aria-hidden="true" />
            <span>Account</span>
          </Link>
          <button type="button" aria-label="Open menu" aria-haspopup="dialog" aria-controls="mobile-menu"
            ref={openMenu} className="route-menu-button"
            {...{commandfor:"mobile-menu",command:"show-modal"}}
            onClick={event => {
              if (!("commandForElement" in event.currentTarget)) mobile.current?.showModal();
            }}>
            <Menu size={23} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
    <MobileMenu ref={mobile} path={path} onClose={() => openMenu.current?.focus({preventScroll:true})} />
  </>;
}
