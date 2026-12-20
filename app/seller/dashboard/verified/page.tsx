import VerificationForm from "../../../components/seller/VerificationForm";
import { VerifiedStar, VERIFIED_TEXT } from "../../../components/VerifiedBadge";
import { dashboardPage, type DashboardHome } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate } from "../../../../lib/orders/text";
import { criterionText, MISSING_TEXT, type SellerTrust } from "../../../../lib/seller/trust";
import { DASHBOARD_TEXT as T } from "../../../../lib/seller/text";

// "Get verified": each criterion with the store's progress, the identity check
// (business details, then a WhatsApp video call), the badge's latest change and lost disputes.
export default async function VerifiedPage() {
  const [{ data, error }, home] = await Promise.all([dashboardPage<SellerTrust>("seller/verification"), dashboardPage<DashboardHome>("seller/me")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const suspended = home.data?.seller.status === "suspended";
  const { progress, request, badge, disputes } = data;
  const done = progress.criteria.filter((c) => c.met).length;
  const identityDone = progress.criteria.find((c) => c.key === "identity")?.met;
  return (
    <>
      <h1>Get verified</h1>
      <section className="dashboard-card">
        {progress.verified ? (
          <p className="verified-now"><VerifiedStar size={22} /> <strong>Your store is Verified.</strong> The badge shows on your store, your products and in search.</p>
        ) : (
          <p><strong>{done} of {progress.criteria.length} done.</strong> The badge comes on by itself once every condition is met (checked every night).</p>
        )}
        <ul className="trust-criteria">
          {progress.criteria.map((c) => {
            const t = criterionText(c);
            return (
              <li key={c.key}>
                <span className={c.met ? "met" : "unmet"} aria-label={c.met ? "Done" : "Not yet"}>{c.met ? "✓" : "○"}</span>
                <span>{t.label} <span className="muted">· {t.progress}</span></span>
              </li>
            );
          })}
        </ul>
        {progress.revoked ? (
          <p className="form-error">Munshi has removed your badge{progress.revoked_note ? `: ${progress.revoked_note}` : "."} Contact Munshi support if you have questions.</p>
        ) : null}
        {!progress.verified && badge?.updated_at && badge.reason ? (
          <p className="muted">
            Badge removed on {formatDate(badge.updated_at)}
            {badge.reason.revoked ? " by Munshi." : badge.reason.missing?.length ? `: ${badge.reason.missing.map((k) => MISSING_TEXT[k] || k).join("; ")}.` : "."}
          </p>
        ) : null}
        <p className="muted">{VERIFIED_TEXT}</p>
      </section>

      <section className="dashboard-card">
        <h2>Identity check</h2>
        {identityDone ? (
          <p>Done{badge?.identity_checked_at ? ` on ${formatDate(badge.identity_checked_at)}` : ""} (WhatsApp video call).</p>
        ) : request?.status === "pending" ? (
          <p>Requested on {formatDate(request.submitted_at)}. Munshi will message you on WhatsApp to arrange a short video call.</p>
        ) : (
          <>
            {request?.status === "rejected" ? (
              <p className="form-error">Your last request couldn&rsquo;t be completed{request.decision_note ? `: ${request.decision_note}` : "."} You can ask again.</p>
            ) : null}
            <p>Send your business details. Munshi then calls you on a short WhatsApp video call to see your ID, your shop and your stock.</p>
            {suspended ? <p className="form-error">{T.suspended}</p> : null}
            <VerificationForm readOnly={suspended} />
          </>
        )}
      </section>

      {disputes ? (
        <section className="dashboard-card">
          <h2>Order disputes</h2>
          <p>
            {disputes.lost ? `${disputes.lost} lost in total, ${disputes.last_12_months} in the last 12 months.` : "No disputes lost."} Buyers see the total on your store page.
          </p>
          {disputes.note ? <p className="munshi-note"><strong>Munshi note on your store page:</strong> {disputes.note}</p> : null}
          <p className="muted">
            A dispute Munshi decides against your store counts for 12 months: the 1st is a warning with a public note, the 2nd lowers your ranking in
            search, the 3rd suspends the store for 7 days, and a 4th leads to a review for permanent removal.
          </p>
        </section>
      ) : null}
    </>
  );
}
