import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate, rupees } from "../../../lib/orders/text";

type Order = { id: string; order_number: string; status: string; source: string; total: number; payment_method: string; payment_status: string; fee_amount: number | null; fee_status: string | null; delivery_city: string | null; store_name: string | null; created_at: string };
const STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"];

// Every order, with filters.
export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; seller_id?: string; q?: string; page?: string }> }) {
  const { status = "", seller_id = "", q = "", page = "1" } = await searchParams;
  const { data, error } = await adminPage<{ orders: Order[] }>("orders/list", { status, seller_id, q, page });
  const link = (s: string) => `/admin/orders?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(seller_id ? { seller_id } : {}), ...(q ? { q } : {}) })}`;
  return (
    <>
      <h1>{T.nav.orders}</h1>
      <form className="admin-search">
        <input className="input" name="q" defaultValue={q} placeholder="Order number, e.g. MM-26-00012" maxLength={30} aria-label={T.search} />
        {status ? <input type="hidden" name="status" value={status} /> : null}
        {seller_id ? <input type="hidden" name="seller_id" value={seller_id} /> : null}
        <button className="btn btn-sm btn-primary">{T.search}</button>
      </form>
      <nav className="tabs" aria-label="Status">
        <Link href={link("")} aria-current={!status ? "page" : undefined}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={link(s)} aria-current={status === s ? "page" : undefined}>{s}</Link>)}
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.orders.length ? <p className="muted">{T.none}</p> : (
        <table className="admin-table">
          <thead><tr><th>Order</th><th>Store</th><th>Status</th><th>Total</th><th>Payment</th><th>Fee</th><th>Placed</th></tr></thead>
          <tbody>
            {data.orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`}>{o.order_number}</Link></td>
                <td>{o.store_name || "—"}</td>
                <td>{o.status}</td>
                <td>{rupees(o.total)}</td>
                <td>{o.payment_method} · {o.payment_status}</td>
                <td>{o.fee_amount != null ? `${rupees(o.fee_amount)} (${o.fee_status})` : "—"}</td>
                <td>{formatDate(o.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href={`${link(status)}&page=${Number(page) + 1}`}>Next page →</Link></p>
    </>
  );
}
