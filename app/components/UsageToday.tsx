// Today's usage against the plan's limits: shown to admins on a
// store's page and next to each buyer, and to a store on its own dashboard.
import { LIMIT_LABELS } from "../../lib/admin/text";

export type Usage = {
  plan: { id: string; slug: string; name: string } | null;
  exempt: boolean;
  items: { key: string; used: number; limit: number | null }[];
} | null;

const TEXT = {
  title: "Today's usage",
  plan: "Plan",
  noLimit: "no limit",
  exempt: "No daily limits apply to this number.",
  resets: "Counts reset at midnight Pakistan time. New questions count over the last 24 hours.",
  full: "limit reached",
};

export default function UsageToday({ usage, compact = false }: { usage: Usage; compact?: boolean }) {
  if (!usage) return null;
  const line = (i: { key: string; used: number; limit: number | null }) =>
    usage.exempt || i.limit == null ? `${i.used} (${TEXT.noLimit})` : `${i.used} of ${i.limit}${i.used >= i.limit ? ` · ${TEXT.full}` : ""}`;
  if (compact) {
    return (
      <p className="muted usage-compact">
        {usage.plan?.name || "—"}{usage.exempt ? " · exempt" : ""} · {usage.items.map((i) => `${LIMIT_LABELS[i.key] || i.key}: ${line(i)}`).join(" · ")}
      </p>
    );
  }
  return (
    <section className="dashboard-card">
      <h2>{TEXT.title}</h2>
      <p>{TEXT.plan}: <strong>{usage.plan?.name || "—"}</strong></p>
      {usage.exempt ? <p className="muted">{TEXT.exempt}</p> : null}
      <ul className="usage-list">
        {usage.items.map((i) => (
          <li key={i.key}>
            <span>{LIMIT_LABELS[i.key] || i.key}</span>
            <strong className={!usage.exempt && i.limit != null && i.used >= i.limit ? "usage-full" : undefined}>{line(i)}</strong>
            {!usage.exempt && i.limit ? <progress max={i.limit} value={Math.min(i.used, i.limit)} aria-label={LIMIT_LABELS[i.key] || i.key} /> : null}
          </li>
        ))}
      </ul>
      <p className="muted">{TEXT.resets}</p>
    </section>
  );
}
