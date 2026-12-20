// Banner views and internal-link clicks, sent in small batches from the browser to this site's
// /api/promo/events (which forwards them to the catalogue service). A view counts once per slide per page view,
// when at least half of the slide has been on screen for a second. /go/ links are counted by the redirect instead.
const views = new Set<string>();
const clicks: string[] = [];
const pending = { views: [] as string[] };
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!pending.views.length && !clicks.length) return;
  const body = JSON.stringify({ views: pending.views.splice(0, 20), clicks: clicks.splice(0, 20) });
  try {
    if (!navigator.sendBeacon?.("/api/promo/events", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/promo/events", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => undefined);
    }
  } catch {
    /* figures are best-effort */
  }
  if (pending.views.length || clicks.length) schedule();
}

function schedule() {
  if (!listening) {
    listening = true;
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  }
  timer ??= setTimeout(flush, 8000);
}

/** Once per slide per page view. */
export function recordPromoView(id: string) {
  if (views.has(id)) return;
  views.add(id);
  pending.views.push(id);
  schedule();
}

/** An internal banner link was opened: sent at once (the page is about to change). */
export function recordPromoClick(id: string) {
  clicks.push(id);
  flush();
}
