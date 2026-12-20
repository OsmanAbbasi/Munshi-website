import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { generatePayouts } from "../../actions";

type List = { status: string; payouts: { id: string; seller_id: string; period_start: string; period_end: string; orders_count: number; gross: number; fees: number; net: number;
  status: string; reference: string | null; paid_at: string | null; created_at: string; store_name: string | null; has_account: boolean }[] };

// Payouts due (made weekly on the payout day, or now), and paid ones.
export default async function PayoutsDue({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status === "paid" ? "paid" : "pending";
  const { data, error } = await adminPage<List>("protected/payouts", { status });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <p><Link href="/admin/protected">← Munshi Protected</Link></p>
      <h1>{status === "paid" ? "Paid payouts" : `Payouts due (${data.payouts.length})`}</h1>
      <p>{status === "paid" ? <Link href="/admin/protected/payouts">Payouts due</Link> : <Link href="/admin/protected/payouts?status=paid">Paid payouts</Link>} · <Link href="/admin/protected/ledger">Ledger and reconciliation</Link></p>
      {status === "pending" ? (
        <ActionForm action={generatePayouts} submit="Make payouts now" confirm="Make payouts now for every store's ready orders (otherwise they are made on the payout day)?" />
      ) : null}
      {data.payouts.length ? (
        <table className="admin-table">
          <tbody>
            {data.payouts.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/admin/protected/payouts/${p.id}`}>{p.store_name || "Store"}</Link></td>
                <td>{p.orders_count} orders</td>
                <td>{rupees(p.gross)} − {rupees(p.fees)} = <strong>{rupees(p.net)}</strong></td>
                <td>{p.status === "paid" ? `paid ${p.paid_at ? formatDate(p.paid_at) : ""} · ${p.reference || ""}` : p.has_account ? "ready to pay" : "no payout account"}</td>
                <td>{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">None.</p>}
    </>
  );
}
