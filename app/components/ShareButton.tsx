"use client";
// Share a store or a product. On phones and tablets the native
// share sheet opens; elsewhere a small panel offers WhatsApp, Facebook, X and Copy link. Shared links
// carry ?ref=share, so visits from them are counted (web_mart, source share).
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export function shareUrl(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("ref", "share");
    return u.toString();
  } catch {
    return url;
  }
}

export default function ShareButton({ url, title, text, label = "Share" }: { url: string; title: string; text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const link = shareUrl(url);
  const message = `${text} ${link}`;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !panel.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  async function share() {
    const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: link });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return; // the buyer closed the sheet
      }
    }
    setCopied(false);
    setOpen((v) => !v);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="share" ref={panel}>
      <button type="button" className="btn btn-outline btn-sm share-button" onClick={share} aria-expanded={open} aria-haspopup="dialog">
        <Icon name="share" size={16} /> {label}
      </button>
      {open ? (
        <div className="share-panel" role="dialog" aria-label={label}>
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer">X</a>
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
          <span className="visually-hidden" role="status">{copied ? "Link copied" : ""}</span>
        </div>
      ) : null}
    </div>
  );
}
