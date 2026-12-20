// The Studio page. Every store sees today's picture search and AI picture limits and the finder; a store
// with Studio switched on also sees its Studio limits, its template, "Run Studio" and its recent batches.
import Link from "next/link";
import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage, type DashboardHome } from "../../../../lib/seller/api";
import { STUDIO_TEXT, opsSummary, type StudioOverview } from "../../../../lib/studio/model";
import StudioMeters from "../../../components/studio/StudioMeters";
import StudioWorkspace from "../../../components/studio/StudioWorkspace";
import PictureFinder from "../../../components/studio/PictureFinder";

const when = (at: string) => new Date(at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const BATCH_STATUS: Record<string, string> = { queued: "Waiting", running: "Working", done: "Finished", failed: "Finished with problems", cancelled: "Cancelled" };

export default async function StudioPage() {
  const [{ data, error }, home] = await Promise.all([dashboardPage<StudioOverview>("seller/studio"), dashboardPage<DashboardHome>("seller/me")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const exempt = home.data?.usage?.exempt === true;
  return (
    <>
      <h1>{STUDIO_TEXT.title}</h1>
      <p className="muted">{data.enabled ? STUDIO_TEXT.intro : STUDIO_TEXT.off}</p>
      <StudioMeters items={data.usage.items} history={data.history} resetsAt={data.usage.resets_at} enabled={data.enabled} exempt={exempt} />
      {data.enabled ? (
        <>
          <section className="dashboard-card" aria-labelledby="studio-template">
            <h2 id="studio-template">Your template</h2>
            <p>{data.template ? <>Version {data.template.version}: {opsSummary(data.template.settings)}</> : "No template yet: Studio uses Munshi's simple look (white background, square)."}</p>
            {data.always_template ? <p className="muted studio-small">Your WhatsApp photos use this template automatically.</p> : null}
            <p className="muted studio-small">{STUDIO_TEXT.mart}</p>
            <Link className="btn btn-outline btn-sm" href="/seller/dashboard/studio/template">{data.template ? "Edit template" : "Make a template"}</Link>
          </section>
          <StudioWorkspace usage={data.usage.items} template={data.template?.settings || null} assets={data.assets || []} samples={data.samples || []} storeName={home.data?.seller.store_name || ""} exempt={exempt} maxPictures={data.max_pictures} />
          <section className="dashboard-card" aria-labelledby="studio-batches">
            <h2 id="studio-batches">Recent batches</h2>
            {data.batches?.length ? (
              <ul className="plain-list studio-batch-list">
                {data.batches.map((b) => (
                  <li key={b.id}>
                    <Link href={`/seller/dashboard/studio/batches/${b.id}`}>{when(b.created_at)}</Link> · {b.total} picture{b.total === 1 ? "" : "s"} · {BATCH_STATUS[b.status] || b.status}
                    {b.done || b.failed ? <span className="muted"> ({b.done} done{b.failed ? `, ${b.failed} couldn't be made` : ""})</span> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="muted">No batches yet. Batches made on WhatsApp stay on WhatsApp.</p>}
          </section>
        </>
      ) : <PictureFinder usage={data.usage.items} studioOn={false} exempt={exempt} />}
    </>
  );
}
