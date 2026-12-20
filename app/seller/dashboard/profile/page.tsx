import ProfileForm from "../../../components/seller/ProfileForm";
import StoreLinkForm from "../../../components/seller/StoreLinkForm";
import { dashboardPage, type DashboardHome, type Profile } from "../../../../lib/seller/api";
import { maskedPhone } from "../../../../lib/accounts/model";
import { errorText } from "../../../../lib/accounts/text";
import { SITE_URL } from "../../../../lib/brand";
import { DASHBOARD_TEXT as T } from "../../../../lib/seller/text";

/** A store link may change once every 30 days: when the next change is allowed, or null for now. */
function nextLinkChange(changedAt: string | null | undefined): string | null {
  const next = Date.parse(changedAt || "") + 30 * 86_400_000;
  return Number.isFinite(next) && next > Date.now() ? new Date(next).toISOString() : null;
}

export default async function ProfilePage() {
  const [{ data, error }, me] = await Promise.all([
    dashboardPage<{ profile: Profile; phone: string | null; categories: string[] }>("seller/profile/get"),
    dashboardPage<DashboardHome>("seller/me"),
  ]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const suspended = data.profile.status === "suspended";
  const nextChange = nextLinkChange(me.data?.seller.slug_changed_at);
  return (
    <>
      <h1>{T.profile.title}</h1>
      {suspended ? <p className="form-error">{T.suspended}</p> : null}
      <ProfileForm profile={data.profile} categories={data.categories} phone={maskedPhone(data.phone)} readOnly={suspended} />
      <StoreLinkForm slug={me.data?.seller.store_slug ?? null} nextChange={nextChange} site={SITE_URL} readOnly={suspended} />
    </>
  );
}
