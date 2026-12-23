"use client";

import { useLayoutEffect } from "react";

/**
 * Drives [data-reveal] (see globals.css): each block fades and rises once, the first time it
 * enters the viewport, including blocks mounted later (a tab switch, a filter). What is already
 * on screen at load is shown at once, so nothing flashes. Off with reduced motion.
 */
export function Reveal() {
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.in = "1";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    const watch = (el: Element) => {
      if (!(el as HTMLElement).dataset.in) io.observe(el);
    };
    // Already on screen at load: shown without animating, so server-rendered content never blinks.
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) (el as HTMLElement).dataset.in = "0";
      else watch(el);
    });
    document.documentElement.classList.add("reveal-on");
    const mo = new MutationObserver((muts) => {
      for (const m of muts)
        m.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          if (n.matches("[data-reveal]")) watch(n);
          n.querySelectorAll("[data-reveal]").forEach(watch);
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      document.documentElement.classList.remove("reveal-on");
      document.querySelectorAll("[data-reveal]").forEach((el) => delete (el as HTMLElement).dataset.in);
    };
  }, []);
  return null;
}
