// Store health. The catalogue service works out each
// store's verdict with its own rules and sends it; this file only shows it: a warning box on the admin
// home and a badge on each store card. No rule is repeated here.
import Link from "next/link";

export type StoreHealth = { kind: "synced" | "live"; level: "ok" | "warn" | "attention" | "unknown" | "off"; code: string; reason: string; hint: string | null };
type Counts = { total: number; ok: number; warn: number; attention: number; unknown: number };
export type StoreHealthReport = {
  summary: { total: number; off: number; synced: Counts; live: Counts; attention: string[] };
  stores: ({ id: string; slug: string; name: string } & StoreHealth)[];
};

const BADGE: Record<StoreHealth["level"], [string, string]> = {
  ok: ["OK", "badge-success"],
  warn: ["Warning", "badge-warning"],
  attention: ["Needs attention", "badge-danger"],
  unknown: ["Not checked yet", "badge-neutral"],
  off: ["Switched off", "badge-neutral"],
};

const when = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) : null;

/** The badge and reason on a store card. */
export function HealthBadge({ health }: { health: StoreHealth | undefined }) {
  if (!health) return null;
  const [label, style] = BADGE[health.level] || BADGE.unknown;
  return (
    <p className="store-health">
      <span className={`badge ${style}`}>{label}</span> <span>{health.reason}</span>
      {health.hint && (health.level === "attention" || health.level === "warn") ? <span className="muted"> · {health.hint}</span> : null}
    </p>
  );
}

/** "Live check: ok 8 Dec 2026, 14:05 (10 results)" for live stores. */
export function LiveCheckLine({ at, status, results }: { at?: string | null; status?: string | null; results?: number | null }) {
  const word = { ok: "ok", empty: "0 results", blocked: "blocked by the site", timed_out: "timed out", error: "failed" }[status || ""];
  return (
    <p className="muted">
      Live check: {at && word ? `${word}, ${when(at)}${status === "ok" && results != null ? ` (${results} results)` : ""}` : "not checked yet"} · every 6 hours
    </p>
  );
}

const counts = (c: Counts, kind: string) =>
  c.total ? `${c.total} ${kind} (${[c.ok && `${c.ok} ok`, c.warn && `${c.warn} warning`, c.attention && `${c.attention} need attention`, c.unknown && `${c.unknown} not checked`].filter(Boolean).join(", ")})` : null;

/** The admin home's warning box: shown only when a store needs attention or has a warning. */
export function StoreHealthBox({ report }: { report: StoreHealthReport | null | undefined }) {
  if (!report?.stores?.length) return null;
  const attention = report.stores.filter((s) => s.level === "attention");
  const warn = report.stores.filter((s) => s.level === "warn");
  const line = [counts(report.summary.synced, "synced"), counts(report.summary.live, "live"), report.summary.off ? `${report.summary.off} off` : null].filter(Boolean).join(" · ");
  return (
    <section className={`dashboard-card store-health-box${attention.length ? " store-health-attention" : ""}`} role={attention.length ? "alert" : "status"}>
      <h2>{attention.length ? `${attention.length} ${attention.length === 1 ? "store needs" : "stores need"} attention` : `${warn.length} ${warn.length === 1 ? "store has" : "stores have"} a warning`}</h2>
      <ul>
        {[...attention, ...warn].map((s) => (
          <li key={s.id}>
            <span className={`badge ${BADGE[s.level][1]}`}>{BADGE[s.level][0]}</span>{" "}
            <Link href={`/admin/integrations#store-${s.slug}`}><strong>{s.name}</strong></Link> ({s.kind}): {s.reason}
            {s.hint ? <span className="muted"> · {s.hint}</span> : null}
          </li>
        ))}
      </ul>
      {line ? <p className="muted">All stores: {line}.</p> : null}
    </section>
  );
}
