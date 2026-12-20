// Munshi Studio for one Mart store in the admin panel: the on/off switch, "always use the
// template", and the store's final daily limits with today's use. The store's own limits (an empty box
// means its type's default), saved per limit; the next request uses them.
import Link from "next/link";
import ActionForm from "./ActionForm";
import { saveStudioOverrides, updateSellerStudio } from "../../admin/actions";

export type StudioUsage = {
  enabled: boolean;
  always_template: boolean;
  types: string[];
  resets_at: string;
  items: { key: string; used: number; limit: number; source: "override" | "default" }[];
} | null;

export const STUDIO_LIMIT_LABELS: Record<string, string> = {
  studio_images: "Studio pictures",
  bg_removals: "Background removals",
  image_searches: "Picture searches",
  ai_generations: "AI pictures",
};
/** One store's own limits: a number replaces the default for that limit; an empty box goes back to the default. */
export function StudioOverrideForm({ kind, storeId, name, items }: { kind: "seller" | "integration"; storeId: string; name: string; items: { key: string; limit: number; source: string }[] }) {
  return (
    <ActionForm action={saveStudioOverrides.bind(null, kind, storeId)} submit="Save limits" className="studio-override-form">
      {items.map((i) => {
        const own = i.source === "override" ? String(i.limit) : "";
        return (
          <label key={i.key}>
            {STUDIO_LIMIT_LABELS[i.key] || i.key}
            <input className="input" name={i.key} type="number" min={0} max={10000} defaultValue={own} placeholder={i.source === "override" ? "" : `default ${i.limit}`}
              aria-label={`${STUDIO_LIMIT_LABELS[i.key] || i.key} a day for ${name}, empty for the default`} />
            <input type="hidden" name={`${i.key}.was`} value={own} />
          </label>
        );
      })}
    </ActionForm>
  );
}

const TYPE_LABELS: Record<string, string> = { mart_normal: "normal", mart_verified: "Verified", mart_protected: "Protected", website: "website" };

export default function StudioPanel({ sellerId, studio }: { sellerId: string; studio: StudioUsage }) {
  return (
    <section className="dashboard-card">
      <h2>Munshi Studio</h2>
      {!studio ? <p className="muted">Not available yet.</p> : (
        <>
          <ActionForm action={updateSellerStudio.bind(null, sellerId)} submit="Save" className="admin-row">
            <label className="checkbox"><input type="checkbox" name="studio_enabled" defaultChecked={studio.enabled} /> Studio on for this store</label>
            <label className="checkbox"><input type="checkbox" name="studio_always_template" defaultChecked={studio.always_template} /> Always use the store&rsquo;s template (don&rsquo;t ask per upload)</label>
          </ActionForm>
          <p className="muted">
            Limits for a {studio.types.map((t) => TYPE_LABELS[t] || t).join(" and ")} store{studio.types.length > 1 ? " (the higher of the two)" : ""}.
            {studio.enabled ? "" : " With Studio off, only picture searches and AI pictures apply."}
          </p>
          <ul className="usage-list">
            {studio.items.map((i) => {
              const off = !studio.enabled && (i.key === "studio_images" || i.key === "bg_removals");
              return (
                <li key={i.key} className={off ? "muted" : undefined}>
                  <span>{STUDIO_LIMIT_LABELS[i.key] || i.key}{i.source === "override" ? " (this store's own limit)" : ""}</span>
                  <strong className={!off && i.used >= i.limit ? "usage-full" : undefined}>{off ? "Studio off" : `${i.used} of ${i.limit}`}</strong>
                  {!off && i.limit ? <progress max={i.limit} value={Math.min(i.used, i.limit)} aria-label={STUDIO_LIMIT_LABELS[i.key] || i.key} /> : null}
                </li>
              );
            })}
          </ul>
          <h3>This store&rsquo;s own limits</h3>
          <p className="muted">A number replaces the default for this store; leave a box empty for the default. The next request uses it.</p>
          <StudioOverrideForm kind="seller" storeId={sellerId} name="this store" items={studio.items} />
          <p className="muted">Counts reset at midnight Pakistan time. The defaults by store type are on the <Link href="/admin/studio">Studio page</Link>.</p>
        </>
      )}
    </section>
  );
}
