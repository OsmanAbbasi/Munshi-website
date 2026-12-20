import Link from "next/link";
import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage } from "../../../../lib/seller/api";
import type { StoreOrders } from "../../../../lib/orders/api";
import { ORDER_TEXT, STORE_STATUS_LABELS, formatDate, rupees } from "../../../../lib/orders/text";

const T = ORDER_TEXT.store;
const STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"] as const;

// The store's own orders; the city only until confirmation.
export default async function DashboardOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const params = await searchParams;
  const status = STATUSES.find((s) => s === params.status) || null;
  const page = Math.max(1, Math.min(499, Number.parseInt(params.page || "1", 10) || 1));
  const { data, error } = await dashboardPage<StoreOrders>("seller/orders/list", { status, page });
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const link = (changes: { status?: string; page?: number }) => {
    const next = new URLSearchParams();
    const s = changes.status ?? status ?? "";
    if (s) next.set("status", s);
    if (changes.page && changes.page > 1) next.set("page", String(changes.page));
    return `/seller/dashboard/orders${next.size ? `?${next}` : ""}`;
  };
  return (
    <>
      <div className="dashboard-heading">
        <h1>{T.title}</h1>
        <Link className="btn btn-ghost btn-sm" href="/seller/dashboard/fees">{ORDER_TEXT.fees.title}</Link>
      </div>
      {data?.waiting ? <p className="notice" role="status">{T.waiting(data.waiting)}</p> : null}
      <nav className="tabs" aria-label={T.title}>
        <Link href={link({ status: "" })} aria-current={!status ? "page" : undefined}>{T.all}</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={link({ status: s })} aria-current={status === s ? "page" : undefined}>{STORE_STATUS_LABELS[s]}</Link>
        ))}
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : data.orders.length === 0 ? <p className="muted">{T.none}</p> : (
        <ul className="order-list">
          {data.orders.map((order) => (
            <li key={order.id}>
              <div>
                <Link href={`/seller/dashboard/orders/${order.id}`}><strong>{order.order_number}</strong></Link>
                <span className={`order-status status-${order.status}`}>{STORE_STATUS_LABELS[order.status] || order.status}</span>
                <p className="muted">{(order.order_items || []).map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}</p>
                <p className="muted">{order.delivery_city ? `${T.city}: ${order.delivery_city} · ` : ""}{formatDate(order.placed_at || order.created_at)} · {order.source === "web" ? "Website" : "WhatsApp"}</p>
              </div>
              <strong>{rupees(order.total)}</strong>
            </li>
          ))}
        </ul>
      )}
      {data && pages > 1 ? (
        <nav className="page-numbers" aria-label="Pages">
          {Array.from({ length: Math.min(pages, 20) }, (_, i) => i + 1).map((n) => (
            <Link key={n} className="btn btn-ghost btn-sm" href={link({ page: n })} aria-current={n === page ? "page" : undefined}>{n}</Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}
