import Link from "next/link";
import { adminPage, type Plan } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { updateBuyer } from "../actions";
import UsageToday, { type Usage } from "../../components/UsageToday";

type Buyer = { id: string; display_name: string | null; phone: string | null; plan_id: string | null; created_via: string; created_at: string; blacklisted: boolean; usage: Usage };

// Buyers: search, change plan, block or unblock (the existing munshi_blacklist).
export default async function AdminBuyers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q = "", page = "1" } = await searchParams;
  const [{ data, error }, plans] = await Promise.all([adminPage<{ buyers: Buyer[] }>("buyers/list", { q, page }), adminPage<{ plans: Plan[] }>("plans/list")]);
  const buyerPlans = (plans.data?.plans || []).filter((p) => p.audience === "buyer");
  return (
    <>
      <h1>{T.nav.buyers}</h1>
      <form className="admin-search">
        <input className="input" name="q" defaultValue={q} placeholder="Name or number" maxLength={60} aria-label={T.search} />
        <button className="btn btn-sm btn-primary">{T.search}</button>
      </form>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.buyers.length ? <p className="muted">{T.none}</p> : (
        <ul className="order-list">
          {data.buyers.map((b) => (
            <li key={b.id} className="admin-item">
              <div>
                <strong><Link href={`/admin/buyers/${b.id}`}>{b.display_name || "(no name)"}</Link></strong> · {b.phone || "—"} · {b.created_via} · {formatDate(b.created_at)}{" "}
                {b.blacklisted ? <span className="order-status status-cancelled">Blocked</span> : null}
                <UsageToday usage={b.usage} compact />
              </div>
              <div className="admin-row">
                <ActionForm action={updateBuyer.bind(null, b.id)} submit="Change plan">
                  <select className="input" name="plan_id" defaultValue={b.plan_id || ""} aria-label="Plan">
                    <option value="">{T.defaultPlan}</option>
                    {buyerPlans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </ActionForm>
                <ActionForm action={updateBuyer.bind(null, b.id)} submit={b.blacklisted ? "Unblock" : "Block"} danger={!b.blacklisted}>
                  {b.blacklisted ? <input type="hidden" name="blacklist" value="off" /> : (
                    <>
                      <input type="hidden" name="blacklist" value="on" />
                      <input className="input" name="reason" maxLength={300} placeholder="Reason" required aria-label="Reason" />
                    </>
                  )}
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p><Link href={`/admin/buyers?q=${encodeURIComponent(q)}&page=${Number(page) + 1}`}>Next page →</Link></p>
    </>
  );
}
