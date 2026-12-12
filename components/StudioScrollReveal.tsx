"use client";

import { useEffect, useRef } from "react";
import "./studio-scroll-reveal.css";

// A small observer local to this page. The server never hides content; only
// groups genuinely below the fold when JS hydrates are armed for motion.
export default function StudioScrollReveal() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.parentElement;
    if (!root || typeof IntersectionObserver !== "function") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    const groups = Array.from(root.querySelectorAll<HTMLElement>("[data-studio-reveal]"));
    const pending = new Set<HTMLElement>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const group = entry.target as HTMLElement;
        if (entry.isIntersecting) finish(group, "enter");
        else if (entry.boundingClientRect.bottom < 0) finish(group, "settled");
      }
    }, { rootMargin: "0px 0px -4% 0px", threshold: 0.1 });

    function finish(group: HTMLElement, state: "enter" | "settled") {
      if (!pending.delete(group)) return;
      observer.unobserve(group);
      group.dataset.revealState = state;
    }

    function targetForHash() {
      try {
        return document.getElementById(decodeURIComponent(location.hash.slice(1)));
      } catch {
        return null;
      }
    }

    const anchor = targetForHash();
    const fold = document.documentElement.clientHeight;
    for (const group of groups) {
      if (group.getBoundingClientRect().top < fold + 12 ||
          group.contains(document.activeElement) || (anchor && (group.contains(anchor) || anchor.contains(group)))) {
        continue;
      }
      pending.add(group);
      group.dataset.revealState = "pending";
      observer.observe(group);
    }

    const focus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const group = target.closest<HTMLElement>("[data-studio-reveal]");
      if (group?.dataset.revealState === "enter") group.dataset.revealState = "settled";
      else if (group) finish(group, "settled");
    };
    const hash = () => {
      const target = targetForHash();
      if (!target) return;
      for (const group of pending) {
        if (target.contains(group) || group.contains(target)) finish(group, "settled");
      }
    };
    const reduce = () => {
      if (!motion.matches) return;
      for (const group of groups) {
        if (group.dataset.revealState === "enter") group.dataset.revealState = "settled";
        else finish(group, "settled");
      }
    };

    root.addEventListener("focusin", focus);
    window.addEventListener("hashchange", hash);
    motion.addEventListener("change", reduce);
    return () => {
      observer.disconnect();
      for (const group of groups) delete group.dataset.revealState;
      root.removeEventListener("focusin", focus);
      window.removeEventListener("hashchange", hash);
      motion.removeEventListener("change", reduce);
    };
  }, []);
  return <span ref={marker} hidden aria-hidden="true" />;
}
