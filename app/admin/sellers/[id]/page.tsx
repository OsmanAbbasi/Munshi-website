import Link from "next/link";
import { adminPage, monthParam, type Plan } from "../../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../../lib/admin/text";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import UsageToday, { type Usage } from "../../../components/UsageToday";
import { updateSeller } from "../../actions";
import AccountActions from "../../../components/admin/AccountActions";
import TrustPanel from "../../../components/admin/TrustPanel";
import BrandPanel from "../../../components/admin/BrandPanel";
import StudioPanel, { type StudioUsage } from "../../../components/admin/StudioPanel";

type Detail = {
  seller: { id: string; store_name: string | null; city: string | null; primary_category: string | null; status: string; plan_id: string | null; phone: string | null; phone_verified_at: string | null; terms_version: string | null; terms_accepted_at: string | null; has_account: boolean; created_at: string };
  effective_plan: Plan | null;
  listings: { allowed: boolean; limit: number | null; used?: number } | null;
  usage: Usage;
  studio?: StudioUsage;
  products: { id: string; product_name: string; retail_price: string | null; quantity: string | null; status: string; created_at: string }[];
  orders: { id: string; order_number: string; status: string; total: number; fee_amount: number | null; fee_status: string | null; created_at: string }[];
  statements: { id: string; period_month: string; orders_count: number; fees_total: number; waived_total: number; status: string }[];
};

// One store: profile, verification, plan, suspension, products, orders and fees.
export default async function AdminSeller({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ data, error }, plans] = await Promise.all([adminPage<Detail>("sellers/get", { seller_id: id }), adminPage<{ plans: Plan[] }>("plans/list")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { seller } = data;
  const sellerPlans = (plans.data?.plans || []).filter((p) => p.audience === "seller");
  const month = monthParam(undefined);
  const suspended = seller.status === "suspended";
  return (
    <>
      <p><Link href="/admin/sellers">← {T.nav.sellers}</Link></p>
      <h1>{seller.store_name || "(no name)"}</h1>
      <section className="dashboard-card">
        <p>Number: {seller.phone || "—"} · City: {seller.city || "—"} · Category: {seller.primary_category || "—"} · Status: {seller.status}</p>
        <p>
          Verification: {seller.phone_verified_at ? `WhatsApp number verified ${formatDate(seller.phone_verified_at)}` : "not verified on the website"} · Terms:{" "}
          {seller.terms_version ? `version ${seller.terms_version}, ${formatDate(seller.terms_accepted_at)}` : "not accepted on the website"}
        </p>
        <p>Plan in use: {data.effective_plan?.name || "—"}{data.listings?.limit != null ? ` · New listings today: ${data.listings.used} of ${data.listings.limit}` : ""}</p>
        <p>
          <a href={`/admin/report?seller_id=${seller.id}&month=${month}&format=pdf`}>This month&rsquo;s report (PDF)</a> ·{" "}
          <a href={`/admin/report?seller_id=${seller.id}&month=${month}&format=csv`}>CSV</a> ·{" "}
          <Link href={`/admin/orders?seller_id=${seller.id}`}>All orders</Link>
        </p>
      </section>
      <UsageToday usage={data.usage} />
      <div className="admin-row">
        <ActionForm action={updateSeller.bind(null, seller.id)} submit="Change plan">
          <label>Plan
            <select className="input" name="plan_id" defaultValue={seller.plan_id || ""}>
              <option value="">{T.defaultPlan}</option>
              {sellerPlans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (inactive)"}</option>)}
            </select>
          </label>
        </ActionForm>
        <ActionForm
          action={updateSeller.bind(null, seller.id)}
          submit={suspended ? "Restore store" : "Suspend store"}
          danger={!suspended}
          confirm={suspended ? undefined : "Suspend this store? Its dashboard becomes read-only and it can't take new orders."}
        >
          <input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
        </ActionForm>
      </div>
      <TrustPanel sellerId={seller.id} />
      <BrandPanel sellerId={seller.id} storeName={seller.store_name || "Store"} />
      <StudioPanel sellerId={seller.id} studio={data.studio ?? null} />
      <AccountActions role="seller" userId={seller.id} />
      <h2>Products ({data.products.length})</h2>
      <table className="admin-table">
        <tbody>
          {data.products.map((p) => (
            <tr key={p.id}><td><Link href={`/products/${p.id}`}>{p.product_name}</Link></td><td>{p.retail_price ? `Rs ${p.retail_price}` : "—"}</td><td>{p.quantity ?? "—"}</td><td>{p.status}</td><td>{formatDate(p.created_at)}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>Recent orders</h2>
      <table className="admin-table">
        <tbody>
          {data.orders.map((o) => (
            <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.order_number}</Link></td><td>{o.status}</td><td>{rupees(o.total)}</td><td>{o.fee_amount != null ? `${rupees(o.fee_amount)} (${o.fee_status})` : "—"}</td><td>{formatDate(o.created_at)}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>Fee statements</h2>
      <table className="admin-table">
        <tbody>
          {data.statements.map((s) => (
            <tr key={s.id}><td>{s.period_month.slice(0, 7)}</td><td>{s.orders_count} orders</td><td>{rupees(s.fees_total)}</td><td>waived {rupees(s.waived_total)}</td><td>{s.status}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
