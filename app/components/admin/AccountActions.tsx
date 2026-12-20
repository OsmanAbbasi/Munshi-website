// An admin's account actions for one buyer or store: warning, suspension for
// 24 h, 48 h or a chosen number of hours, permanent ban, or lift; each needs a reason, is audited and is
// sent to the person on WhatsApp. Below, the full history.
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "./ActionForm";
import { accountAction, storeVisibility } from "../../admin/actions";

type History = {
  person: { id: string; name: string | null; phone: string | null; status: string | null; since: string };
  restriction: { restricted: boolean; kind?: string; until?: string | null; reason?: string | null };
  blocked: boolean;
  actions: { id: string; kind: string; reason: string; starts_at: string; ends_at: string | null; created_at: string; lifted_at: string | null }[];
  // Stores only: hidden or deleted by an admin, and how many products are listed or hidden.
  store?: { hidden_at: string | null; deleted_at: string | null; listed: number; hidden_products: number } | null;
};

const Reason = ({ placeholder }: { placeholder: string }) => <input className="input" name="reason" maxLength={500} required placeholder={placeholder} aria-label="Reason" />;

/** A store's listing on the marketplace. Nothing is hidden or deleted automatically: for a banned store the admin chooses. */
function StoreVisibility({ userId, banned, store }: { userId: string; banned: boolean; store: NonNullable<History["store"]> }) {
  const state = store.deleted_at
    ? `Deleted forever on ${formatDate(store.deleted_at)}. Orders stay in the records.`
    : store.hidden_at
      ? `Hidden since ${formatDate(store.hidden_at)} (${store.hidden_products} products hidden).`
      : `Listed (${store.listed} products on the marketplace).`;
  return (
    <>
      <h3>Store and products</h3>
      <p>{state}</p>
      {!banned && !store.hidden_at ? <p className="muted">Hiding or deleting is available after a permanent ban.</p> : null}
      <div className="admin-row">
        {banned && !store.hidden_at ? (
          <ActionForm action={storeVisibility.bind(null, userId, "hide")} submit="Hide store and products" danger
            confirm="Hide this store and all its products from the marketplace? You can show them again later.">
            <Reason placeholder="Why it is hidden" />
          </ActionForm>
        ) : null}
        {store.hidden_at && !store.deleted_at ? (
          <ActionForm action={storeVisibility.bind(null, userId, "show")} submit="Show again">
            <Reason placeholder="Why it is shown again" />
          </ActionForm>
        ) : null}
        {banned && !store.deleted_at ? (
          <ActionForm action={storeVisibility.bind(null, userId, "delete")} submit="Delete forever" danger
            confirm="Delete this store's products and photos forever? This can't be undone. Products with orders are kept only as order records.">
            <Reason placeholder="Why it is deleted" />
            <input className="input" name="confirm" required maxLength={10} placeholder="Type DELETE" aria-label="Type DELETE to confirm" autoComplete="off" />
          </ActionForm>
        ) : null}
      </div>
    </>
  );
}

export default async function AccountActions({ role, userId }: { role: "buyer" | "seller"; userId: string }) {
  const { data, error } = await adminPage<History>("accounts/history", { role, user_id: userId });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const r = data.restriction;
  const who = role === "seller" ? "store" : "buyer";
  return (
    <section className="dashboard-card account-actions" id="account-actions">
      <h2>Account actions</h2>
      <p>
        {data.person.name || "—"} · <strong>{data.person.phone || "no number"}</strong> ·{" "}
        {r.restricted
          ? <span className="order-status status-cancelled">{r.kind === "ban" ? "Banned" : `Suspended until ${formatDate(r.until)}`}</span>
          : <span className="order-status status-delivered">Active</span>}
        {data.blocked ? " · number blocked" : ""}
      </p>
      {r.restricted && r.reason ? <p className="muted">Reason: {r.reason}</p> : null}
      <div className="admin-row">
        <ActionForm action={accountAction.bind(null, role, userId, "warning")} submit="Send warning">
          <Reason placeholder="Warning reason (sent to them)" />
        </ActionForm>
        {r.kind !== "ban" ? (
          <ActionForm action={accountAction.bind(null, role, userId, "suspension")} submit="Suspend" danger
            confirm={`Suspend this ${who}? ${role === "seller" ? "Orders and questions pause and the dashboard becomes read-only" : "They can't order, ask or review"} until it ends.`}>
            <select className="input" name="hours" defaultValue="24" aria-label="How long">
              <option value="24">24 hours</option><option value="48">48 hours</option><option value="custom">Other (hours)</option>
            </select>
            <input className="input" name="custom_hours" type="number" min={1} max={720} placeholder="Hours (1-720)" aria-label="Hours" />
            <Reason placeholder="Reason (sent to them)" />
          </ActionForm>
        ) : null}
        {r.kind !== "ban" ? (
          <ActionForm action={accountAction.bind(null, role, userId, "ban")} submit="Ban permanently" danger
            confirm={`Ban this ${who} permanently? Their number is blocked${role === "seller" ? ". The store's products stay listed (marked not taking orders) until you hide or delete them" : ""}.`}>
            <Reason placeholder="Reason (malicious or scam)" />
          </ActionForm>
        ) : null}
        {r.restricted ? (
          <ActionForm action={accountAction.bind(null, role, userId, "lift")} submit={r.kind === "ban" ? "Lift ban" : "Lift suspension"}>
            <Reason placeholder="Why it is lifted" />
          </ActionForm>
        ) : null}
      </div>
      {role === "seller" && data.store ? <StoreVisibility userId={userId} banned={r.kind === "ban"} store={data.store} /> : null}
      <h3>History</h3>
      {data.actions.length ? (
        <table className="admin-table">
          <tbody>
            {data.actions.map((a) => (
              <tr key={a.id}>
                <td>{formatDate(a.created_at)}</td>
                <td>{a.kind}{a.ends_at ? ` until ${formatDate(a.ends_at)}` : ""}{a.lifted_at ? ` (ended ${formatDate(a.lifted_at)})` : ""}</td>
                <td>{a.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">No warnings, suspensions or bans.</p>}
    </section>
  );
}
