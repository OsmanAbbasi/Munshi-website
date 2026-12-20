import Link from "next/link";
import { adminPage } from "../../../../../lib/admin/api";
import { errorText } from "../../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../../lib/orders/text";
import { PAYOUT_STATUS } from "../../../../../lib/protected";
import ActionForm from "../../../../components/admin/ActionForm";
import { cancelPayout, markPayoutPaid } from "../../../actions";

type Detail = {
  payout: { id: string; seller_id: string; period_start: string; period_end: string; gross: number; fees: number; net: number; status: string; reference: string | null; paid_at: string | null; created_at: string; store_name: string | null };
  orders: { id: string; order_number: string; total: number; held_amount: number | null; refunded_amount: number; fee_amount: number | null; fee_status: string | null; payout_status: string; release_at: string | null }[];
  account: { account_title: string; bank_name: string; account_number: string } | null;
};

// One payout. Pay the store by bank transfer, then mark it paid with the reference.
export default async function PayoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await adminPage<Detail>("protected/payout", { payout_id: id });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const p = data.payout;
  return (
    <>
      <p><Link href="/admin/protected/payouts">← Payouts</Link></p>
      <h1>Payout · {p.store_name || "Store"}</h1>
      <section className="dashboard-card">
        <p>{rupees(p.gross)} − fees {rupees(p.fees)} = <strong>{rupees(p.net)}</strong> · {p.status}{p.paid_at ? ` ${formatDate(p.paid_at)} · ${p.reference || ""}` : ""}</p>
        {p.status === "pending" ? (
          data.account ? (
            <dl className="account-details">
              <div><dt>Account title</dt><dd>{data.account.account_title}</dd></div>
              <div><dt>Bank or wallet</dt><dd>{data.account.bank_name}</dd></div>
              <div><dt>IBAN / number</dt><dd><strong>{data.account.account_number}</strong></dd></div>
            </dl>
          ) : <p className="form-error">This store has no payout account. Ask it to add one before paying.</p>
        ) : null}
      </section>
      <table className="admin-table">
        <tbody>
          {data.orders.map((o) => {
            const gross = Math.max(Number(o.held_amount || 0) - Number(o.refunded_amount || 0), 0);
            const fee = o.fee_status === "deducted" ? Math.min(Number(o.fee_amount || 0), gross) : 0;
            return (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}#protected`}>{o.order_number}</Link></td>
                <td>{rupees(gross)}{Number(o.refunded_amount) ? ` (after ${rupees(o.refunded_amount)} refunded)` : ""}</td>
                <td>fee {rupees(fee)}{o.fee_status === "waived" ? " (waived)" : ""}</td>
                <td>{PAYOUT_STATUS[o.payout_status] || o.payout_status}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {p.status === "pending" ? (
        <div className="admin-row">
          <ActionForm action={markPayoutPaid.bind(null, p.id)} submit="Mark paid" confirm={`Mark ${rupees(p.net)} paid to ${p.store_name || "the store"}? Send the bank transfer first.`}>
            <input className="input" name="reference" required minLength={2} maxLength={80} placeholder="Bank transfer reference" aria-label="Reference" />
          </ActionForm>
          <ActionForm action={cancelPayout.bind(null, p.id)} submit="Cancel payout" danger confirm="Cancel this payout? Its orders go into the next one." />
        </div>
      ) : null}
    </>
  );
}
