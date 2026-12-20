import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";

type Seller = { id: string; store_name: string | null; city: string | null; status: string; plan_id: string | null; phone: string | null; phone_verified_at: string | null; has_account: boolean; created_at: string };

// Sellers: search by store name, number or city.
export default async function AdminSellers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q = "", page = "1" } = await searchParams;
  const { data, error } = await adminPage<{ sellers: Seller[] }>("sellers/list", { q, page });
  return (
    <>
      <h1>{T.nav.sellers}</h1>
      <form className="admin-search">
        <input className="input" name="q" defaultValue={q} placeholder="Store name, number or city" maxLength={60} aria-label={T.search} />
        <button className="btn btn-sm btn-primary">{T.search}</button>
      </form>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.sellers.length ? <p className="muted">{T.none}</p> : (
        <table className="admin-table">
          <thead><tr><th>Store</th><th>Number</th><th>City</th><th>Status</th><th>Website account</th><th>Joined</th></tr></thead>
          <tbody>
            {data.sellers.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/admin/sellers/${s.id}`}>{s.store_name || "(no name)"}</Link></td>
                <td>{s.phone || "—"}</td>
                <td>{s.city || "—"}</td>
                <td>{s.status}</td>
                <td>{s.phone_verified_at ? "Verified" : s.has_account ? "Yes" : "WhatsApp only"}</td>
                <td>{formatDate(s.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href={`/admin/sellers?q=${encodeURIComponent(q)}&page=${Number(page) + 1}`}>Next page →</Link></p>
    </>
  );
}
