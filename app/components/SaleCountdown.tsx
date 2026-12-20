"use client";
// "Ends in 1d 6h" when less than 48 hours are left, otherwise "Ends 18 Dec" (Pakistan time).
// Updates once a minute while shown. The first render may differ from the server's by a minute, so the text
// node ignores that difference.
import { useEffect, useState } from "react";
import { countdownText, endsSoon } from "../../lib/sale-text";

export default function SaleCountdown({ endsAt, className }: { endsAt: string; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  const soon = endsSoon(endsAt, now);
  useEffect(() => {
    if (!soon) return;
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [soon]);
  const text = countdownText(endsAt, now);
  if (!text) return null;
  return (
    <span className={`sale-countdown${className ? ` ${className}` : ""}`}>
      <time dateTime={new Date(endsAt).toISOString()} suppressHydrationWarning>{text}</time>
    </span>
  );
}
