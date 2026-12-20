import Link from "next/link";
import { adminPage, monthParam } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { rupees } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { buildStatements, updateStatement } from "../actions";

type Statement = { id: string; seller_id: string; store_name: string | null; orders_count: number; fees_total: number; waived_total: number; status: string; due_on: string | null; paid_at: string | null; note: string | null };

// Monthly fee statements: build them for a month, mark them issued or paid, add notes.
export default async function AdminFees({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = monthParam((await searchParams).month);
  const { data, error } = await adminPage<{ statements: Statement[] }>("fees/list", { month });
  return (
    <>
      <h1>{T.nav.fees}</h1>
      <form className="admin-search">
        <input className="input" type="month" name="month" defaultValue={month} aria-label="Month" />
        <button className="btn btn-sm btn-primary">Show</button>
      </form>
      <ActionForm action={buildStatements.bind(null, month)} submit={`Build statements for ${month}`}>
        <p className="muted">Counts every order confirmed in the month. Issued and paid statements are not changed.</p>
      </ActionForm>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.statements.length ? <p className="muted">{T.none}</p> : (
        <ul className="order-list">
          {data.statements.map((s) => (
            <li key={s.id} className="admin-item">
              <div>
                <Link href={`/admin/sellers/${s.seller_id}`}><strong>{s.store_name || "—"}</strong></Link> · {s.orders_count} orders · fees {rupees(s.fees_total)} · waived {rupees(s.waived_total)}
                {s.due_on ? ` · due ${s.due_on}` : ""} · <span className="order-status">{s.status}</span>
              </div>
              <ActionForm action={updateStatement.bind(null, s.id)} submit={T.save} className="admin-row">
                <select className="input" name="status" defaultValue={s.status} aria-label="Status">
                  <option value="open">Open</option><option value="issued">Issued</option><option value="paid">Paid</option>
                </select>
                <input className="input" name="note" defaultValue={s.note || ""} maxLength={300} placeholder="Note" aria-label="Note" />
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
