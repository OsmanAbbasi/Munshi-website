import ProtectedForms from "../../../components/seller/ProtectedForms";
import { ProtectedShield } from "../../../components/ProtectedBadge";
import { dashboardPage } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate } from "../../../../lib/orders/text";
import { PROTECTION_PANEL } from "../../../../lib/protected";

export type SellerProtected = {
  available: boolean; switch_on: boolean; enabled: boolean; accepted_version: string | null; accepted_at: string | null;
  terms: { text: string; version: string } | null; fee: { rate: number; minimum: number } | null; return_window_hours: number;
  payout: { account_title: string; bank_name: string; last4: string; updated_at: string } | null; open_orders: number;
};

// "Offer Munshi Protected payment". Shown only while Munshi has switched it on
// (or the store still has it on). Needs a payout account and the current terms.
export default async function ProtectedPage() {
  const { data, error } = await dashboardPage<SellerProtected>("seller/protected");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  if (!data.available) return <><h1>Munshi Protected</h1><p className="muted">Not available yet.</p></>;
  return (
    <>
      <h1><ProtectedShield size={24} /> Offer Munshi Protected payment</h1>
      <section className="dashboard-card">
        <p>{data.enabled ? <strong>On: every new order is paid through Munshi.</strong> : <strong>Off.</strong>}{data.accepted_at ? <span className="muted"> · terms {data.accepted_version} accepted {formatDate(data.accepted_at)}</span> : null}</p>
        <p className="muted">Buyers see: &ldquo;{PROTECTION_PANEL}&rdquo;</p>
        <ul>
          <li>Buyers pay Munshi; Munshi holds the payment until {Math.round(data.return_window_hours / 24)} days after delivery.</li>
          <li>Munshi pays you weekly, minus the Protected fee{data.fee ? ` (${(data.fee.rate * 100).toFixed(2).replace(/\.00$/, "")}%, at least Rs ${data.fee.minimum})` : ""}.</li>
          <li>While it is on, your store offers no cash on delivery or direct transfers.</li>
          <li>Every order needs a courier and tracking number. Don&rsquo;t send an order until Munshi tells you the payment is in.</li>
          <li>Returns for faulty, not-as-described, wrong-item and missing-parts orders, with you paying return shipping. Change-of-mind returns only if your returns policy allows them.</li>
          <li>You can turn it off when no Protected order is still waiting for payment, held, in a return or in a dispute; it changes new orders only.</li>
        </ul>
      </section>
      <ProtectedForms data={data} />
    </>
  );
}
