"use client";
// One banner slot. Rotates only with more than one live slide, at the slot's own interval; pauses
// on hover, on keyboard focus and while the tab is hidden; never rotates by itself when the device asks for
// reduced motion (the arrows and dots still work). Swipe on touch screens. Later slides load their pictures only
// when first shown (the next one just before). A view counts once per slide when half of it has been on screen
// for a second.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { PromoSlide } from "../../../lib/promo-model";
import { recordPromoClick, recordPromoView } from "../../../lib/promo-events";
import PromoSlideView from "./PromoSlideView";

type Props = {
  slides: PromoSlide[];
  label: string;
  className?: string;
  /** Desktop and phone shapes, for example "2 / 1" and "1 / 1". */
  ratio?: string;
  phoneRatio?: string;
  /** The homepage's first main slide: its picture loads straight away. */
  loadFirst?: boolean;
  variant?: "auto" | "desktop" | "phone";
  /** Admin preview: no figures recorded, links not followed. */
  preview?: boolean;
};

export default function PromoCarousel({ slides, label, className, ratio, phoneRatio, loadFirst = false, variant = "auto", preview = false }: Props) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<Set<number>>(() => new Set([0]));
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [still, setStill] = useState(true);
  const frame = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const touch = useRef<number | null>(null);
  const current = Math.min(index, Math.max(0, count - 1));

  const go = useCallback((next: number) => {
    const target = ((next % count) + count) % count;
    setIndex(target);
    setShown((before) => (before.has(target) ? before : new Set(before).add(target)));
  }, [count]);

  // Auto-rotation is decided in the browser (reduced motion, hidden tab).
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(media.matches || document.visibilityState === "hidden");
    update();
    media.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => { media.removeEventListener("change", update); document.removeEventListener("visibilitychange", update); };
  }, []);

  const paused = count < 2 || hover || focus || still;
  const interval = slides[current]?.intervalMs || 6000;
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => go(current + 1), interval);
    return () => clearTimeout(timer);
  }, [paused, current, interval, go]);

  // Views: half of the slot on screen for a second, once per slide per page view.
  useEffect(() => {
    if (preview || !frame.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting && entry.intersectionRatio >= 0.5; }, { threshold: [0, 0.5, 1] });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [preview]);
  const activeId = slides[current]?.id;
  useEffect(() => {
    if (preview || !activeId) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      if (visible.current && document.visibilityState === "visible") recordPromoView(activeId);
      else timer = setTimeout(check, 1000);
    };
    timer = setTimeout(check, 1000);
    return () => clearTimeout(timer);
  }, [activeId, preview]);

  if (!count) return null;
  const next = (current + 1) % count;
  const style = { "--promo-ratio": ratio || "2 / 1", "--promo-phone-ratio": phoneRatio || ratio || "2 / 1" } as CSSProperties;

  return (
    <div
      ref={frame}
      className={`promo-frame promo-carousel${className ? ` ${className}` : ""}`}
      style={style}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocus(false); }}
      onTouchStart={(event) => { touch.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        const end = event.changedTouches[0]?.clientX;
        if (start === null || end === undefined || count < 2 || Math.abs(end - start) < 40) return;
        go(current + (end < start ? 1 : -1));
      }}
    >
      {slides.map((slide, i) => {
        const active = i === current;
        const body = (
          <PromoSlideView
            slide={slide}
            variant={variant}
            eager={loadFirst && i === 0}
            deferred={!shown.has(i) && !(i === next && count > 1)}
          />
        );
        const link = slide.href && !preview
          ? slide.outbound
            ? <a className="promo-link" href={slide.href} rel={slide.sponsored ? "sponsored nofollow" : "nofollow"} tabIndex={active ? 0 : -1}>{body}</a>
            : <Link className="promo-link" href={slide.href} tabIndex={active ? 0 : -1} onClick={() => recordPromoClick(slide.id)}>{body}</Link>
          : body;
        return (
          <div
            key={slide.id}
            className={`promo-item${active ? " active" : ""}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${slide.alt}`}
            aria-hidden={!active}
            inert={!active}
          >
            {link}
          </div>
        );
      })}
      {count > 1 ? (
        <>
          <button type="button" className="promo-arrow prev" aria-label={`Previous: ${label}`} onClick={() => go(current - 1)}>‹</button>
          <button type="button" className="promo-arrow next" aria-label={`Next: ${label}`} onClick={() => go(current + 1)}>›</button>
          <div className="promo-dots">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                className="promo-dot"
                aria-label={`Show banner ${i + 1} of ${count}`}
                aria-current={i === current ? "true" : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
