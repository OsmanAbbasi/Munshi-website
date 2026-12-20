import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { moderate } from "../actions";

type Flag = {
  id: string; user_role: "seller" | "buyer"; user_id: string; hit_kind: string; strike_count: number; status: string; reviewer_note: string | null; created_at: string;
  person: { name: string | null; phone: string | null; status?: string } | null;
  messages: { id: number; inquiry_code: string | null; body_original: string; body_delivered: string | null; filter_hits: string[]; created_at: string }[];
};

// Moderation: open flags with the original text (admins only) next to what was delivered.
export default async function AdminModeration({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status || "open";
  const { data, error } = await adminPage<{ flags: Flag[] }>("moderation/list", { status });
  return (
    <>
      <h1>{T.nav.moderation}</h1>
      <nav className="tabs" aria-label="Status">
        {["open", "actioned", "reviewed"].map((s) => <Link key={s} href={`/admin/moderation?status=${s}`} aria-current={status === s ? "page" : undefined}>{s}</Link>)}
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.flags.length ? <p className="muted">{T.none}</p> : data.flags.map((f) => (
        <section key={f.id} className="dashboard-card">
          <h2>
            {f.user_role === "seller" ? <Link href={`/admin/sellers/${f.user_id}`}>{f.person?.name || "Store"}</Link> : f.person?.name || "Buyer"} ({f.user_role}) · {f.person?.phone || "—"}
          </h2>
          <p className="muted">{f.strike_count} messages with hidden contact details in 30 days · first kind: {f.hit_kind} · {formatDate(f.created_at)}{f.reviewer_note ? ` · note: ${f.reviewer_note}` : ""}</p>
          <table className="admin-table">
            <thead><tr><th>Question</th><th>Original (admins only)</th><th>Delivered</th><th>Caught</th></tr></thead>
            <tbody>
              {f.messages.map((m) => <tr key={m.id}><td>{m.inquiry_code || "—"}</td><td>{m.body_original}</td><td>{m.body_delivered || "—"}</td><td>{m.filter_hits.join(", ")}</td></tr>)}
            </tbody>
          </table>
          {f.status === "open" ? (
            <div className="admin-row">
              <ActionForm action={moderate.bind(null, f.id, "warn")} submit="Warn on WhatsApp">
                <input className="input" name="note" maxLength={500} placeholder="Note (admins only)" aria-label="Note" />
              </ActionForm>
              <ActionForm action={moderate.bind(null, f.id, "suspend")} submit={f.user_role === "seller" ? "Suspend store" : "Block buyer"} danger confirm="Are you sure?">
                <input className="input" name="note" maxLength={500} placeholder="Reason" aria-label="Reason" />
              </ActionForm>
              <ActionForm action={moderate.bind(null, f.id, "dismiss")} submit="Dismiss">
                <input type="hidden" name="note" value="" />
              </ActionForm>
            </div>
          ) : null}
        </section>
      ))}
    </>
  );
}
