"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import MobileMenu from "./MobileMenu";
import Wordmark from "./Wordmark";

const coverPages = new Set([
  "/", "/flights", "/activities", "/hotels", "/bus", "/holidays", "/packages",
  "/terms", "/privacy-policy", "/cancellation-refund", "/user-agreement", "/declaration", "/contact",
]);

export default function Header() {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const overPhoto = coverPages.has(pathname) || /^\/(flights-routes|holidays)\//.test(pathname);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  return <>
    <header className={overPhoto ? "v-mast v-mast-overlay" : "v-mast"}>
      <div className="v-headbar">
        <Wordmark />
        <button ref={trigger} type="button" className="v-menu-toggle" aria-label="Open menu"
          aria-haspopup="dialog" aria-controls="mobile-menu"
          {...{commandfor: "mobile-menu", command: "show-modal"}}
          onClick={event => {
            // Invoker commands work before hydration. Older browsers need the same action in JS.
            if (!("commandForElement" in event.currentTarget)) dialog.current?.showModal();
          }}>
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </div>
    </header>
    <MobileMenu ref={dialog} path={pathname} onClose={() => trigger.current?.focus({preventScroll:true})} />
  </>;
}
