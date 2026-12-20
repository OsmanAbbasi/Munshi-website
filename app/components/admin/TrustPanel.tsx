// One store's trust record for admins: identity check (video call), the
// Verified badge with each criterion, revoke or restore, requests and strikes.
import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import { BUSINESS_TYPES, criterionText, STRIKE_TEXT, type Progress } from "../../../lib/seller/trust";
import ActionForm from "./ActionForm";
import { verificationDecide, badgeRevoke, strikeReviewDone } from "../../admin/actions";
import { VerifiedStar } from "../VerifiedBadge";

type StoreTrust = {
  trust: {
    identity_checked: boolean; identity_checked_at: string | null; identity_check_method: string | null; identity_check_note: string | null;
    verified_badge: boolean; badge_updated_at: string | null; badge_revoked_at: string | null; badge_revoked_note: string | null;
    disputes_lost: number; strikes_12m: number; search_penalty: boolean; munshi_note: string | null; removal_review_at: string | null;
  };
  progress: Progress | null;
  requests: { id: string; business_name: string; business_type: string; city: string; address: string; description: string; call_time: string | null;
    status: string; decision_note: string | null; submitted_at: string; decided_at: string | null }[];
  strikes: { id: string; dispute_id: string; strike_number: number; consequence: string; public_note: string | null; created_at: string; order_number: string | null }[];
};

const Note = ({ placeholder }: { placeholder: string }) => <input className="input" name="note" maxLength={500} required placeholder={placeholder} aria-label="Note" />;

export default async function TrustPanel({ sellerId }: { sellerId: string }) {
  const { data, error } = await adminPage<StoreTrust>("trust/store", { seller_id: sellerId });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const t = data.trust;
  const pending = data.requests.find((r) => r.status === "pending");
  return (
    <section className="dashboard-card" id="trust">
      <h2>Verified badge and disputes</h2>
      <p>
        {t.verified_badge ? <><VerifiedStar /> <strong>Verified</strong></> : <strong>Not verified</strong>}
        {t.badge_updated_at ? <span className="muted"> · changed {formatDate(t.badge_updated_at)}</span> : null}
        {t.badge_revoked_at ? <span className="order-status status-cancelled"> Revoked{t.badge_revoked_note ? `: ${t.badge_revoked_note}` : ""}</span> : null}
      </p>
      {data.progress ? (
        <ul className="trust-criteria">
          {data.progress.criteria.map((c) => (
            <li key={c.key}><span className={c.met ? "met" : "unmet"}>{c.met ? "✓" : "○"}</span> <span>{criterionText(c).label} <span className="muted">· {criterionText(c).progress}</span></span></li>
          ))}
        </ul>
      ) : null}
      <p>
        Identity: {t.identity_checked
          ? `checked ${t.identity_checked_at ? formatDate(t.identity_checked_at) : ""} (${t.identity_check_method === "video_call" ? "video call" : t.identity_check_method}) · ${t.identity_check_note || ""}`
          : "not checked"}
      </p>
      <div className="admin-row">
        {!t.identity_checked ? (
          <ActionForm action={verificationDecide.bind(null, sellerId, pending?.id || null, "checked")} submit="Mark identity checked (video call)"
            confirm="Record that you checked this store's ID, shop and stock on a WhatsApp video call?">
            <Note placeholder="What you saw on the call (required; no ID numbers)" />
          </ActionForm>
        ) : null}
        {pending ? (
          <ActionForm action={verificationDecide.bind(null, sellerId, pending.id, "rejected")} submit="Reject request" danger>
            <Note placeholder="Why (sent to the store)" />
          </ActionForm>
        ) : null}
        {t.badge_revoked_at ? (
          <ActionForm action={badgeRevoke.bind(null, sellerId, false)} submit="Restore badge">
            <Note placeholder="Why it is restored" />
          </ActionForm>
        ) : (
          <ActionForm action={badgeRevoke.bind(null, sellerId, true)} submit="Revoke badge" danger
            confirm="Revoke this store's Verified badge? It stays off until you restore it, and the store is told why.">
            <Note placeholder="Why (sent to the store)" />
          </ActionForm>
        )}
        {t.removal_review_at ? (
          <ActionForm action={strikeReviewDone.bind(null, sellerId)} submit="Reviewed (keep store)">
            <span className="muted">Flagged for removal review since {formatDate(t.removal_review_at)}. To remove it, ban the store above.</span>
          </ActionForm>
        ) : null}
      </div>
      {pending ? (
        <div className="review-note">
          <strong>Request {formatDate(pending.submitted_at)}:</strong> {pending.business_name} · {BUSINESS_TYPES[pending.business_type] || pending.business_type} · {pending.city}
          <br />{pending.address}<br />{pending.description}{pending.call_time ? <><br />Call: {pending.call_time}</> : null}
        </div>
      ) : null}
      <h3>Disputes lost: {t.disputes_lost} ({t.strikes_12m} in 12 months){t.search_penalty ? " · ranked lower in search" : ""}</h3>
      {t.munshi_note ? <p className="munshi-note">Public Munshi note: {t.munshi_note}</p> : null}
      {data.strikes.length ? (
        <table className="admin-table">
          <tbody>
            {data.strikes.map((s) => (
              <tr key={s.id}>
                <td>{formatDate(s.created_at)}</td>
                <td>#{s.strike_number} · {STRIKE_TEXT[s.consequence] || s.consequence}</td>
                <td><Link href={`/admin/disputes/${s.dispute_id}`}>{s.order_number || "dispute"}</Link></td>
                <td>{s.public_note || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">No strikes.</p>}
      {data.requests.filter((r) => r.status !== "pending").length ? (
        <p className="muted">Earlier requests: {data.requests.filter((r) => r.status !== "pending").map((r) => `${formatDate(r.submitted_at)} ${r.status}${r.decision_note ? ` (${r.decision_note})` : ""}`).join(" · ")}</p>
      ) : null}
    </section>
  );
}
