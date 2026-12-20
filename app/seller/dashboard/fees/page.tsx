import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage } from "../../../../lib/seller/api";
import type { Fees } from "../../../../lib/orders/api";
import { ORDER_TEXT, formatDate, rupees } from "../../../../lib/orders/text";

const T = ORDER_TEXT.fees;
const monthName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// This month's fees and past statements.
export default async function DashboardFeesPage() {
  const { data, error } = await dashboardPage<Fees>("seller/fees");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <h1>{T.title}</h1>
      <p className="muted">{T.intro}</p>
      {data.settings ? <p className="muted">{T.rule(data.settings.fee_rate, data.settings.fee_minimum, dayName(data.settings.fee_waiver_until))}</p> : null}
      <section className="dashboard-card">
        <h2>{T.thisMonth}: {monthName(data.month)}</h2>
        <div className="stat-row">
          <div className="stat"><strong>{rupees(data.accrued)}</strong><span>{T.accrued}</span></div>
          <div className="stat"><strong>{rupees(data.waived)}</strong><span>{T.waived}</span></div>
        </div>
        <h3>{T.orders}</h3>
        {data.orders.length ? (
          <ul className="plain-list">
            {data.orders.map((o) => (
              <li key={o.order_number}>{o.order_number} · {rupees(o.total)} · {formatDate(o.confirmed_at)} · {rupees(o.fee_amount)} {T.feeStatus(o.fee_status)}</li>
            ))}
          </ul>
        ) : <p className="muted">{ORDER_TEXT.store.none}</p>}
      </section>
      <section className="dashboard-card">
        <h2>{T.statements}</h2>
        {data.statements.length ? (
          <ul className="plain-list">
            {data.statements.map((s) => (
              <li key={s.period_month}>
                {monthName(s.period_month)} · {s.orders_count} · {rupees(s.fees_total)} · {T.statementStatus(s.status)}{s.due_on && s.status !== "paid" ? ` (${T.due(dayName(s.due_on))})` : ""}
              </li>
            ))}
          </ul>
        ) : <p className="muted">{T.noStatements}</p>}
      </section>
    </>
  );
}
