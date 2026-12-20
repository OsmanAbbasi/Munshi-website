import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";

type Entry = { id: number; at: string; actor: string; action: string; target_table: string; target_id: string | null; old_values: Record<string, unknown> | null; new_values: Record<string, unknown> | null };

// Every admin change: who, what, when, old and new values (never a secret).
export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = (await searchParams).page || "1";
  const { data, error } = await adminPage<{ entries: Entry[] }>("audit", { page });
  return (
    <>
      <h1>{T.nav.audit}</h1>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.entries.length ? <p className="muted">{T.none}</p> : (
        <table className="admin-table">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Record</th><th>Before</th><th>After</th></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.at)}</td><td>{e.actor}</td><td>{e.action}</td><td>{e.target_table} {e.target_id || ""}</td>
                <td><code>{e.old_values ? JSON.stringify(e.old_values) : "—"}</code></td><td><code>{e.new_values ? JSON.stringify(e.new_values) : "—"}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href={`/admin/audit?page=${Number(page) + 1}`}>Older →</Link></p>
    </>
  );
}
