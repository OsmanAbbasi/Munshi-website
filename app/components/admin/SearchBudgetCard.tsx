// The picture search budget on the admin home. Serper's credits left (from its
// account page when read, otherwise the sign-up credit minus Munshi's count), SerpApi this month, AI pictures today,
// the other services today, saved-result use, and a warning at 80% of each limit.

export type SearchBudget = {
  serper: { remaining: number; floor: number; signup_credit: number; checked_at: string | null; from_account: boolean };
  serpapi: { month_used: number; monthly_cap: number; hourly_cap: number; checked_at: string | null };
  generation: { today: number; daily_limit: number; neurons_today: number; neurons_per_image: number; paused_until: string | null };
  searxng_enabled: boolean;
  today: Record<string, { searches: number; failures: number; neurons: number } | undefined>;
  month: Record<string, number | undefined>;
  warnings: string[];
};

const time = (value: string | null) => (value ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) : null);
const n = (value: number | undefined | null) => (value ?? 0).toLocaleString("en-US");

export const SEARCH_WARNINGS: Record<string, string> = {
  serper: "Serper's free credits are 80% used. Below the floor Munshi stops using Serper and keeps the rest for admin tests.",
  serpapi: "SerpApi has used 80% of this month's searches.",
  cloudflare: "AI pictures today have reached 80% of the overall daily limit.",
};

export function SearchBudgetWarnings({ budget }: { budget: SearchBudget | null | undefined }) {
  if (!budget?.warnings?.length) return null;
  return <>{budget.warnings.map((w) => (SEARCH_WARNINGS[w] ? <p key={w} className="notice safety-line" role="alert">{SEARCH_WARNINGS[w]}</p> : null))}</>;
}

export default function SearchBudgetCard({ budget }: { budget: SearchBudget | null | undefined }) {
  return (
    <section className="dashboard-card search-budget">
      <h2>Picture search budget</h2>
      {!budget ? <p className="muted">Not available yet.</p> : (
        <>
          <dl className="budget-list">
            <dt>Serper credits left</dt>
            <dd>
              {n(budget.serper.remaining)} <span className="muted">(stops at {n(budget.serper.floor)}; {budget.serper.from_account ? `read from Serper ${time(budget.serper.checked_at)}` : `estimated from ${n(budget.serper.signup_credit)} sign-up credits`})</span>
            </dd>
            <dt>SerpApi this month</dt>
            <dd>{n(budget.serpapi.month_used)} of {n(budget.serpapi.monthly_cap)} <span className="muted">(at most {n(budget.serpapi.hourly_cap)} an hour)</span></dd>
            <dt>AI pictures today</dt>
            <dd>
              {n(budget.generation.today)} of {n(budget.generation.daily_limit)} <span className="muted">(about {n(budget.generation.neurons_today)} Neurons of Cloudflare&apos;s free 10,000)</span>
              {budget.generation.paused_until ? <span className="badge badge-warning">Cloudflare limit reached until {time(budget.generation.paused_until)}</span> : null}
            </dd>
            <dt>Today</dt>
            <dd>
              Saved results used {n(budget.today.cache?.searches)} · Serper {n(budget.today.serper?.searches)} · SerpApi {n(budget.today.serpapi?.searches)}
              {" "}· SearXNG {budget.searxng_enabled ? n(budget.today.searxng?.searches) : "off"} · Pexels {n(budget.today.pexels?.searches)} · Unsplash {n(budget.today.unsplash?.searches)}
            </dd>
          </dl>
          <p className="muted">Days reset at midnight Pakistan time. Saved results are kept 30 days and used by every store.</p>
        </>
      )}
    </section>
  );
}
