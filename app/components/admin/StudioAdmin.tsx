// The pieces of Munshi Studio's admin screens. Server components; every form is
// a bound Server Action that the catalogue service checks (admins only), validates and writes to the audit log.
//   StudioServiceUsage   picture search budget, AI pictures, today's Studio jobs, the services' memory
//   StudioSettingsForm   search budget and Studio settings
//   StudioDefaultsTable  the default daily limits by store type
//   StudioStoreCard      one store: switches, final limits with today's use, its own limits
//   StudioGalleryGrid    the last 7 days of Studio pictures and AI pictures, with "Remove picture"
import Link from "next/link";
import ActionForm from "./ActionForm";
import { StudioOverrideForm } from "./StudioPanel";
import { removeStudioPicture, saveStudioDefaults, saveStudioSettings, saveStudioSwitch } from "../../admin/actions";
import {
  GALLERY_SOURCES, LIMIT_LABELS, STALE_MS, STORE_TYPES, STORE_TYPE_LABELS, STUDIO_LIMIT_KEYS, STUDIO_SETTINGS,
  megabytes, reportAge, seconds, type GalleryItem, type StudioAdminData, type StudioStore,
} from "../../../lib/admin/studio";

const n = (value: number | null | undefined) => (value ?? 0).toLocaleString("en-US");
const time = (value: string | null | undefined) => (value ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");
/** The services' memory caps (systemd MemoryMax in deploy/studio). */
const MEMORY_CAP_MB: Record<string, number> = { studio: 700, cutout: 900 };
const SERVICE_NAMES: Record<string, string> = { studio: "Studio", cutout: "Background removal" };
const REQUEST_NAMES: Record<string, string> = { search: "Picture searches", generate: "AI pictures", preview: "Template previews" };
const CLOUDFLARE_FREE_NEURONS = 10_000;

function Meter({ label, used, limit, unit = "" }: { label: string; used: number; limit: number; unit?: string }) {
  const full = limit > 0 && used >= limit * 0.8;
  return (
    <li>
      <span>{label}</span>
      <strong className={full ? "usage-full" : undefined}>{n(used)}{unit} of {n(limit)}{unit}</strong>
      {limit > 0 ? <progress max={limit} value={Math.min(used, limit)} aria-label={`${label}: ${n(used)} of ${n(limit)}`} /> : null}
    </li>
  );
}

export function StudioServiceUsage({ data, now }: { data: StudioAdminData; /** Development preview only (a fixed time). */ now?: number }) {
  const { studio, search } = data;
  const searx = search?.today.searxng;
  const searxOk = searx ? Math.max(0, searx.searches - searx.failures) : 0;
  return (
    <>
      <section className="dashboard-card" aria-labelledby="studio-search-usage">
        <h2 id="studio-search-usage">Picture search and AI pictures</h2>
        {!search ? <p className="muted">Not available yet.</p> : (
          <>
            <ul className="usage-list">
              <Meter label="SerpApi this month" used={search.serpapi.month_used} limit={search.serpapi.monthly_cap} />
              <Meter label="AI pictures today (Cloudflare)" used={search.generation.today} limit={search.generation.daily_limit} />
              <Meter label="Cloudflare Neurons today (about)" used={search.generation.neurons_today} limit={CLOUDFLARE_FREE_NEURONS} />
            </ul>
            <dl className="budget-list">
              <dt>Serper credits left</dt>
              <dd>{n(search.serper.remaining)} <span className="muted">(stores stop at {n(search.serper.floor)}; {search.serper.from_account ? `read from Serper ${time(search.serper.checked_at)}` : "estimated from the sign-up credit"})</span></dd>
              <dt>SearXNG</dt>
              <dd>{search.searxng_enabled ? <>On · {n(searx?.searches)} today · {searx?.searches ? `${percent(searxOk, searx.searches)} worked` : "no searches yet"}</> : "Off"}</dd>
              <dt>Today</dt>
              <dd>Pexels {n(search.today.pexels?.searches)} · Unsplash {n(search.today.unsplash?.searches)} · Serper {n(search.today.serper?.searches)} · SerpApi {n(search.today.serpapi?.searches)} · saved results {n(search.today.cache?.searches)}</dd>
              {search.generation.paused_until ? <><dt>Cloudflare</dt><dd><span className="badge badge-warning">Daily limit reached until {time(search.generation.paused_until)}</span></dd></> : null}
            </dl>
          </>
        )}
      </section>

      <section className="dashboard-card" aria-labelledby="studio-jobs-today">
        <h2 id="studio-jobs-today">Studio today</h2>
        <ul className="usage-list">
          <Meter label="Studio pictures, all stores" used={studio.global.studio_images} limit={studio.global.studio_jobs_daily_global} />
        </ul>
        <dl className="budget-list">
          <dt>Pictures</dt>
          <dd>{n(studio.jobs.done)} done · {n(studio.jobs.failed)} failed · {n(studio.jobs.waiting)} waiting{studio.jobs.cancelled ? ` · ${n(studio.jobs.cancelled)} cancelled` : ""}</dd>
          <dt>From</dt>
          <dd>WhatsApp {n(studio.jobs.whatsapp)} · dashboard {n(studio.jobs.dashboard)}</dd>
          <dt>Average per picture</dt>
          <dd>{seconds(studio.jobs.average_ms)}</dd>
          <dt>Requests</dt>
          <dd>
            {Object.keys(REQUEST_NAMES).map((kind) => {
              const r = studio.requests[kind];
              return <span key={kind} className="studio-admin-pair">{REQUEST_NAMES[kind]} {n(r?.total)}{r?.failed ? ` (${n(r.failed)} failed)` : ""}</span>;
            })}
          </dd>
          <dt>Use by all stores</dt>
          <dd>{STUDIO_LIMIT_KEYS.map((k) => <span key={k} className="studio-admin-pair">{LIMIT_LABELS[k]} {n(studio.usage[k])}</span>)}</dd>
          <dt>Stores with Studio</dt>
          <dd>{n(studio.stores.sellers)} Mart · {n(studio.stores.websites)} website</dd>
        </dl>
      </section>

      <section className="dashboard-card" aria-labelledby="studio-services">
        <h2 id="studio-services">Services</h2>
        <ul className="usage-list">
          {["studio", "cutout"].map((name) => {
            const s = studio.services[name];
            const age = reportAge(s?.updated_at, now);
            const stale = age === null || age > STALE_MS;
            return (
              <li key={name} className="studio-service">
                <span>
                  {SERVICE_NAMES[name]}{" "}
                  {stale ? <span className="badge badge-warning">{age === null ? "No report yet" : `No report for ${Math.round(age / 60_000)} min`}</span>
                    : <span className={`badge ${s?.ok === false ? "badge-warning" : "badge-success"}`}>{s?.ok === false ? "Not ready" : "Running"}</span>}
                </span>
                <strong>{s?.rss_mb != null ? `${n(s.rss_mb)} MB of ${n(MEMORY_CAP_MB[name])} MB` : "memory unknown"}</strong>
                {s?.rss_mb != null ? <progress max={MEMORY_CAP_MB[name]} value={Math.min(s.rss_mb, MEMORY_CAP_MB[name])} aria-label={`${SERVICE_NAMES[name]} memory`} /> : null}
                <span className="muted studio-small studio-service-detail">
                  {s?.done != null ? `${n(s.done)} done, ${n(s.failed)} failed since it started` : ""}{s?.average_ms ? ` · ${seconds(s.average_ms)} each` : ""}{s?.model ? ` · ${s.model}` : ""} · reported {time(s?.updated_at)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="muted studio-small">Studio files (7 days, then deleted): {megabytes(studio.files_bytes)}. Studio writes these reports every minute; days reset at midnight Pakistan time.</p>
      </section>
    </>
  );
}

export function StudioSettingsForm({ settings }: { settings: Record<string, number | boolean> }) {
  return (
    <section className="dashboard-card" aria-labelledby="studio-settings">
      <h2 id="studio-settings">Settings</h2>
      <ActionForm action={saveStudioSettings} submit="Save settings" className="studio-settings">
        <input type="hidden" name="searxng_present" value="1" />
        {STUDIO_SETTINGS.map((s) => (
          s.boolean ? (
            <label key={s.key} className="checkbox studio-setting">
              <input type="checkbox" name={s.key} defaultChecked={settings[s.key] === true} /> {s.label}
              <small className="muted">{s.help}</small>
            </label>
          ) : (
            <label key={s.key} className="studio-setting">
              {s.label}
              <input className="input" name={s.key} type="number" min={s.min} max={s.max} required defaultValue={Number(settings[s.key] ?? 0)} />
              <small className="muted">{s.help}</small>
            </label>
          )
        ))}
      </ActionForm>
    </section>
  );
}

export function StudioDefaultsTable({ defaults }: { defaults: StudioAdminData["studio"]["defaults"] }) {
  return (
    <section className="dashboard-card" aria-labelledby="studio-defaults">
      <h2 id="studio-defaults">Default limits a day</h2>
      <p className="muted">Each store gets its type&rsquo;s limit unless it has its own. A store that is both Verified and Protected gets the higher one. The next request uses a change.</p>
      <ActionForm action={saveStudioDefaults} submit="Save defaults" className="studio-defaults">
        <div className="studio-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th scope="col">Limit</th>{STORE_TYPES.map((t) => <th key={t} scope="col">{STORE_TYPE_LABELS[t]}</th>)}</tr>
            </thead>
            <tbody>
              {STUDIO_LIMIT_KEYS.map((k) => (
                <tr key={k}>
                  <th scope="row">{LIMIT_LABELS[k]}</th>
                  {STORE_TYPES.map((t) => (
                    <td key={t}>
                      <input className="input" name={`${k}.${t}`} type="number" min={0} max={10000} required defaultValue={defaults[k]?.[t] ?? 0}
                        aria-label={`${LIMIT_LABELS[k]} for a ${STORE_TYPE_LABELS[t]}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ActionForm>
    </section>
  );
}

export function StudioStoreCard({ store }: { store: StudioStore }) {
  const types = store.types.filter((t) => t !== "website").map((t) => (t === "mart_normal" ? "normal" : STORE_TYPE_LABELS[t] || t)).join(" + ");
  return (
    <li className="studio-admin-store">
      <p className="studio-admin-store-head">
        <strong>{store.kind === "seller" ? <Link href={`/admin/sellers/${store.id}`}>{store.name}</Link> : store.name}</strong>
        <span className="muted studio-small">{store.kind === "seller" ? `Munshi Mart${types ? ` · ${types}` : ""}` : "Website store"}{store.status !== "active" ? ` · ${store.status}` : ""}</span>
        <span className={`badge ${store.enabled ? "badge-success" : "badge-neutral"}`}>{store.enabled ? "Studio on" : "Studio off"}</span>
      </p>
      <ul className="studio-admin-limits">
        {store.items.map((i) => {
          const off = !store.enabled && (i.key === "studio_images" || i.key === "bg_removals");
          return (
            <li key={i.key} className={off ? "muted" : undefined}>
              <span>{LIMIT_LABELS[i.key] || i.key}</span>{" "}
              <strong className={!off && i.limit > 0 && i.used >= i.limit ? "usage-full" : undefined}>{off ? "Studio off" : `${n(i.used)} of ${n(i.limit)}`}</strong>
              {i.source === "override" ? <span className="badge badge-primary">own limit</span> : null}
            </li>
          );
        })}
      </ul>
      <ActionForm action={saveStudioSwitch.bind(null, store.kind, store.id)} submit="Save" className="admin-row">
        <label className="checkbox"><input type="checkbox" name="studio_enabled" defaultChecked={store.enabled} /> Studio on</label>
        <label className="checkbox"><input type="checkbox" name="studio_always_template" defaultChecked={store.always_template} /> Always use the store&rsquo;s template</label>
      </ActionForm>
      <details>
        <summary>This store&rsquo;s own limits</summary>
        <p className="muted studio-small">A number replaces the default for this store; an empty box means the default.</p>
        <StudioOverrideForm kind={store.kind} storeId={store.id} name={store.name} items={store.items} />
      </details>
    </li>
  );
}

const CHANNEL: Record<string, string> = { whatsapp: "WhatsApp", dashboard: "Dashboard" };

export function StudioGalleryGrid({ items }: { items: GalleryItem[] }) {
  if (!items.length) return <p className="muted">No pictures in the last 7 days for this choice.</p>;
  return (
    <ul className="studio-admin-gallery">
      {items.map((item) => (
        <li key={`${item.type}:${item.id}`} className="studio-admin-picture">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {item.url ? <img src={item.url} alt={`${item.type === "ai" ? "AI picture" : "Studio picture"} for ${item.store_name || "an unknown store"}`} loading="lazy" /> : <span className="studio-job-empty" />}
          <p className="studio-small">
            <strong>{item.store_name || "Store not known"}</strong><br />
            <span className="muted">{GALLERY_SOURCES[item.source] || item.source}{item.channel ? ` · ${CHANNEL[item.channel]}` : ""} · {time(item.at)}</span>
            {item.product_name ? <><br /><span className="muted">&ldquo;{item.product_name}&rdquo;</span></> : null}
          </p>
          <details>
            <summary>Remove picture</summary>
            <ActionForm action={removeStudioPicture.bind(null, item.type, item.id)} submit="Remove" danger
              confirm="Remove this picture from every listing that uses it? The store sees your reason." className="studio-remove-form">
              <input className="input" name="reason" required minLength={3} maxLength={300} placeholder="Reason the store will see" aria-label="Reason the store will see" />
            </ActionForm>
          </details>
        </li>
      ))}
    </ul>
  );
}
