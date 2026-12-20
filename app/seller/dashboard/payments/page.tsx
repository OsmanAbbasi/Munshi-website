import PaymentMethods from "../../../components/seller/PaymentMethods";
import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage, type DashboardHome } from "../../../../lib/seller/api";
import type { PaymentMethod } from "../../../../lib/orders/api";
import { formatDate, rupees } from "../../../../lib/orders/text";

type Payouts = {
  summary: { awaiting?: number; held: number; ready: number; paid: number; fees: number; refunded: number } | null;
  payouts: { id: string; period_start: string; period_end: string; orders_count: number; gross: number; fees: number; net: number; status: string; reference: string | null; paid_at: string | null; created_at: string }[];
  payout_account: { account_title: string; bank_name: string; last4: string } | null;
};

// How buyers can pay this store. With Munshi
// Protected, the money Munshi holds, what is ready, what was paid, fees, refunds and the payouts.
export default async function DashboardPaymentsPage() {
  const [{ data, error }, home, prot] = await Promise.all([
    dashboardPage<{ methods: PaymentMethod[]; cod_enabled: boolean }>("seller/payments/get"),
    dashboardPage<DashboardHome>("seller/me"),
    dashboardPage<{ available: boolean; enabled: boolean }>("seller/protected"),
  ]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const protectedShown = Boolean(prot.data?.available);
  const payouts = protectedShown ? await dashboardPage<Payouts>("seller/protected/payouts") : null;
  const s = payouts?.data?.summary;
  return (
    <>
      <h1>Payments</h1>
      {protectedShown && s ? (
        <section className="dashboard-card">
          <h2>Munshi Protected</h2>
          <div className="payout-figures">
            <div><span>Waiting for buyers to pay Munshi</span><strong>{rupees(s.awaiting || 0)}</strong></div>
            <div><span>Held by Munshi (return window)</span><strong>{rupees(s.held)}</strong></div>
            <div><span>Ready for the next payout</span><strong>{rupees(s.ready)}</strong></div>
            <div><span>Paid to you</span><strong>{rupees(s.paid)}</strong></div>
            <div><span>Protected fees deducted</span><strong>{rupees(s.fees)}</strong></div>
            <div><span>Refunded to buyers</span><strong>{rupees(s.refunded)}</strong></div>
          </div>
          {payouts?.data?.payout_account ? (
            <p className="muted">Paid to {payouts.data.payout_account.account_title} · {payouts.data.payout_account.bank_name} · ending {payouts.data.payout_account.last4}</p>
          ) : null}
          <h3>Payouts</h3>
          {payouts?.data?.payouts.length ? (
            <table className="admin-table">
              <tbody>
                {payouts.data.payouts.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDate(p.created_at)}</td>
                    <td>{p.orders_count} {p.orders_count === 1 ? "order" : "orders"}</td>
                    <td>{rupees(p.gross)} − fees {rupees(p.fees)} = <strong>{rupees(p.net)}</strong></td>
                    <td>{p.status === "paid" ? `Paid ${p.paid_at ? formatDate(p.paid_at) : ""} · ref ${p.reference || ""}` : "Being paid"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No payouts yet. Munshi pays weekly once orders are past their return window.</p>}
        </section>
      ) : null}
      <p className="muted">
        {prot.data?.enabled
          ? "Munshi Protected is on: buyers pay Munshi, and these direct payment methods are not offered while it is on."
          : <>Buyers pay you directly: cash on delivery, or a transfer to an account you add here. A buyer sees your account details only for their own order, after you confirm it.{protectedShown ? "" : " Munshi never collects or holds buyers’ money."}</>}
      </p>
      <PaymentMethods methods={data.methods} codEnabled={data.cod_enabled} readOnly={home.data?.seller.status === "suspended"} />
    </>
  );
}
