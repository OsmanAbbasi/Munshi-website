import Link from "next/link";
import { adminPage } from "../../lib/admin/api";
import { ADMIN_TEXT as T, bytes, pct } from "../../lib/admin/text";
import { errorText } from "../../lib/accounts/text";
import SearchBudgetCard, { SearchBudgetWarnings, type SearchBudget } from "../components/admin/SearchBudgetCard";
import { StoreHealthBox, type StoreHealthReport } from "../components/admin/StoreHealth";

type Overview = {
  sellers: number | null; buyers: number | null; active_products: number | null; orders_waiting: number | null; open_flags: number | null; connect_requests: number | null;
  usage: { taken_at?: string; database_bytes?: number; storage_bytes?: number; database_limit_bytes?: number; storage_limit_bytes?: number; database_warning?: boolean; storage_warning?: boolean };
  search_budget?: SearchBudget | null;
  // Store health: stores that need attention or have a warning; may be null.
  store_health?: StoreHealthReport | null;
};

// Overview with database and storage use and the 70% warning.
export default async function AdminHome() {
  const { data, error } = await adminPage<Overview>("overview");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const u = data.usage || {};
  const cards: [string, number | null, string][] = [
    ["Sellers", data.sellers, "/admin/sellers"], ["Buyers", data.buyers, "/admin/buyers"], ["Active products", data.active_products, "/admin/sellers"],
    ["Orders waiting for a store", data.orders_waiting, "/admin/orders?status=placed"], ["Open moderation flags", data.open_flags, "/admin/moderation"],
    ["Munshi Connect requests", data.connect_requests, "/admin"],
  ];
  return (
    <>
      <h1>{T.title}</h1>
      {u.database_warning ? <p className="notice safety-line" role="alert">{T.usageWarning("The database", pct(u.database_bytes || 0, u.database_limit_bytes || 0))}</p> : null}
      {u.storage_warning ? <p className="notice safety-line" role="alert">{T.usageWarning("Photo storage", pct(u.storage_bytes || 0, u.storage_limit_bytes || 0))}</p> : null}
      <SearchBudgetWarnings budget={data.search_budget} />
      <StoreHealthBox report={data.store_health} />
      <div className="admin-cards">
        {cards.map(([label, value, href]) => (
          <Link key={label} className="dashboard-card" href={href}><strong className="admin-number">{value ?? "—"}</strong><span>{label}</span></Link>
        ))}
      </div>
      <section className="dashboard-card">
        <h2>Database and storage</h2>
        {u.taken_at ? (
          <>
            <p>Database: {bytes(u.database_bytes || 0)} of {bytes(u.database_limit_bytes || 0)} ({pct(u.database_bytes || 0, u.database_limit_bytes || 0)}%)</p>
            <p>Photo storage: {bytes(u.storage_bytes || 0)} of {bytes(u.storage_limit_bytes || 0)} ({pct(u.storage_bytes || 0, u.storage_limit_bytes || 0)}%)</p>
            <p className="muted">Measured nightly; last {new Date(u.taken_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}.</p>
          </>
        ) : <p className="muted">No measurement yet. The nightly job records it.</p>}
      </section>
      <SearchBudgetCard budget={data.search_budget} />
    </>
  );
}
