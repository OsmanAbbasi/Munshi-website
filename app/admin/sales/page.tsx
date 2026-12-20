import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { endStoreSale } from "../actions";
import DealsReadiness, { type Readiness } from "../../components/admin/DealsReadiness";
import { saleSummary, type SaleRow } from "../../../lib/seller/sales";

type AdminSale = SaleRow & { store_id: string; store_name: string | null };

// Every store's current and scheduled sales; an admin can end any of them with a reason
// the store sees on its dashboard. Admins only.
export default async function AdminSales() {
  const [{ data, error }, ready] = await Promise.all([adminPage<{ sales: AdminSale[] }>("sales"), adminPage<Readiness>("deals")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const r = ready.data;
  return (
    <>
      <h1>Sales</h1>
      {/* The Deals page switch, the partner deals switch and the readiness card. */}
      {r ? <DealsReadiness r={r} /> : null}
      <p className="muted">Current and scheduled sales of every store. Prices come from the database&rsquo;s price rules; ending a sale puts prices back at once.</p>
      {data.sales.length ? data.sales.map((s) => (
        <section key={s.id} className="dashboard-card">
          <h2>{s.name} <small className="muted">{s.store_name || "Store"}</small></h2>
          <p className="muted">{saleSummary({ ...s, product_count: s.product_count ?? 0, categories: s.categories || [] })} · {formatDate(s.starts_at)} – {formatDate(s.ends_at)}</p>
          <ActionForm action={endStoreSale.bind(null, s.id)} submit="End sale" danger confirm={`End "${s.name}" now? The store sees your reason.`}>
            <input className="input" name="reason" required minLength={3} maxLength={300} placeholder="Reason the store will see" aria-label={`Reason for ending ${s.name}`} />
          </ActionForm>
        </section>
      )) : <p className="muted">No current or scheduled sales.</p>}
    </>
  );
}
