import { adminPage, type Plan } from "../../../lib/admin/api";
import { ADMIN_TEXT as T, LIMIT_LABELS } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import ActionForm from "../../components/admin/ActionForm";
import { updatePlan } from "../actions";

// Product-photo searches moved to Studio's image_searches limit; they are set per store type, not per plan.
const SELLER_KEYS = ["listings_per_day", "imports_per_day"];
const BUYER_KEYS = ["buyer_searches_per_day", "group_searches_per_day", "inquiries_per_day"];

// Plans: limits and fee settings. A change applies to WhatsApp and the website at once.
export default async function AdminPlans() {
  const { data, error } = await adminPage<{ plans: Plan[] }>("plans/list");
  return (
    <>
      <h1>{T.nav.plans}</h1>
      <p className="muted">An empty box means today&rsquo;s standard value (for new listings: no limit). Changes apply to the next request on WhatsApp and the website.</p>
      {!data ? <p className="form-error">{errorText(error)}</p> : data.plans.map((p) => (
        <section key={p.id} className="dashboard-card">
          <h2>{p.name} <span className="muted">({p.slug}, {p.audience}{p.is_default ? ", default" : ""})</span></h2>
          <ActionForm action={updatePlan.bind(null, p.id)} submit={T.save} className="form-grid">
            <label>Name<input className="input" name="name" defaultValue={p.name} maxLength={80} required /></label>
            {(p.audience === "seller" ? SELLER_KEYS : BUYER_KEYS).map((key) => (
              <label key={key}>{LIMIT_LABELS[key]}
                <input className="input" name={`limit_${key}`} type="number" min={0} max={10000} step={1} defaultValue={p.limits?.[key] ?? ""} />
              </label>
            ))}
            {p.audience === "seller" ? (
              <>
                <label>Order fee (% of the order amount)<input className="input" name="order_fee_rate" type="number" min={0} max={50} step={0.01} defaultValue={p.order_fee_rate != null ? Number(p.order_fee_rate) * 100 : ""} required /></label>
                <label>Minimum fee (Rs)<input className="input" name="order_fee_minimum" type="number" min={0} max={100000} step={1} defaultValue={p.order_fee_minimum ?? ""} required /></label>
                <label>Munshi Protected fee (%; empty = marketplace setting, 5%)<input className="input" name="protected_fee_rate" type="number" min={0} max={50} step={0.01} defaultValue={p.protected_fee_rate != null ? Number(p.protected_fee_rate) * 100 : ""} /></label>
                <label>Munshi Protected minimum (Rs; empty = Rs 50)<input className="input" name="protected_fee_minimum" type="number" min={0} max={100000} step={1} defaultValue={p.protected_fee_minimum ?? ""} /></label>
                <label>No fees on orders confirmed before<input className="input" name="fee_waiver_until" type="date" defaultValue={p.fee_waiver_until || ""} /></label>
              </>
            ) : null}
          </ActionForm>
        </section>
      ))}
    </>
  );
}
