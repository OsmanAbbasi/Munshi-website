"use client";
// Gentle fade-in for panels below the first screen. Panels that
// are already on screen are never hidden, nothing is hidden without JavaScript, and nothing moves
// under prefers-reduced-motion. Only opacity and transform change, so there is no layout shift.
import { useEffect } from "react";

export default function RevealOnScroll({ selector = "[data-reveal]" }: { selector?: string }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const below = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight,
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const el of below) {
      el.dataset.reveal = "waiting";
      observer.observe(el);
    }
    return () => {
      observer.disconnect();
      for (const el of below) el.dataset.reveal = "";
    };
  }, [selector]);
  return null;
}
