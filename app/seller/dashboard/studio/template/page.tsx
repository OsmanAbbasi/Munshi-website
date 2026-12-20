// The Studio template editor. Saving makes a new version; older versions can be loaded or restored.
import Link from "next/link";
import { errorText } from "../../../../../lib/accounts/text";
import { dashboardPage, type DashboardHome } from "../../../../../lib/seller/api";
import { DEFAULT_OPS, STUDIO_ERRORS, STUDIO_TEXT, type StudioOverview } from "../../../../../lib/studio/model";
import TemplateEditor from "../../../../components/studio/TemplateEditor";

export default async function StudioTemplatePage() {
  const [{ data, error }, home] = await Promise.all([dashboardPage<StudioOverview>("seller/studio"), dashboardPage<DashboardHome>("seller/me")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <p><Link href="/seller/dashboard/studio">← Studio</Link></p>
      <h1>Studio template</h1>
      {!data.enabled ? <p className="form-error">{STUDIO_ERRORS.studio_off}</p> : (
        <>
          <p className="muted">How your Studio pictures look: background, product size, logo, text and frame. {STUDIO_TEXT.mart}</p>
          <TemplateEditor mode="template" initial={data.template?.settings || DEFAULT_OPS} assets={data.assets || []} samples={data.samples || []}
            versions={data.versions || []} activeVersion={data.template?.version ?? null} storeName={home.data?.seller.store_name || ""} />
        </>
      )}
    </>
  );
}
