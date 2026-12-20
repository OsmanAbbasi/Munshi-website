"use client";
// The admin "Homepage banners" screen. Slots (on/off, interval, live count), each slot's slides (drag or
// arrow buttons to reorder; activate, deactivate, duplicate, delete), and the slide editor with character counters,
// picture uploads, the link picker (search lists, never typed ids), schedule, Sponsored, and a live preview drawn with
// the homepage's own banner component. The catalogue service checks everything again when saving.
import { useState, useTransition, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import ImageUpload from "../media/ImageUpload";
import PromoCarousel from "../promo/PromoCarousel";
import { errorText } from "../../../lib/accounts/text";
import type { PromoSlide, SlotKey } from "../../../lib/promo-model";
import { reorderSlides, saveSlide, saveSlot, searchTargets, slideAction, type SlideInput, type Target } from "../../admin/banner-actions";

type Stats = { views_7: number; clicks_7: number; views_30: number; clicks_30: number };
type SlideRow = Omit<SlideInput, "eyebrow" | "headline" | "subtitle" | "cta_label" | "link_target"> & {
  id: string; eyebrow: string | null; headline: string | null; subtitle: string | null; cta_label: string | null; link_target: string | null;
  sort: number; href: string | null; link_broken: boolean; live: boolean; stats: Stats; target_label: string | null;
};
export type BannerData = {
  settings: { deals_page_enabled: boolean; promo_default_interval_ms: number };
  slots: { key: SlotKey; label: string; enabled: boolean; interval_ms: number | null; live: number }[];
  slides: SlideRow[];
};
type Family = { slug: string; name: string };

const MAIN = new Set(["home_main", "deals_main"]);
const SLOT_ORDER: SlotKey[] = ["home_main", "home_side_top", "home_side_bottom", "deals_main"];
const LIMITS = { title_internal: 80, eyebrow: 24, headline: 40, subtitle: 70, cta_label: 18, alt_text: 160 } as const;
const LINKS: [string, string][] = [
  ["none", "No link"], ["store", "A Munshi Mart store"], ["product", "A product"], ["category", "A category"],
  ["konnect_store", "A Konnect partner website"], ["deals", "The Deals page"], ["path", "A page on this site"], ["external", "An outside website"],
];
const BG: [string, string][] = [["green", "Green"], ["deep_green", "Deep green"], ["dark_gold", "Dark gold"], ["cream", "Cream"]];

/** "2026-12-10T09:00" (Pakistan time, for the date inputs) from an ISO time, and back. */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 5 * 3_600_000).toISOString().slice(0, 16) : "");
const fromLocal = (value: string) => (value ? new Date(`${value}:00+05:00`).toISOString() : null);
const pct = (clicks: number, views: number) => (views ? `${((clicks / views) * 100).toFixed(1)}%` : "–");

function blank(slot: SlotKey): SlideInput {
  return {
    id: null, slot_key: slot, mode: "designed", title_internal: "", eyebrow: "", headline: "", subtitle: "", cta_label: "",
    bg_style: "green", bg_image_url: null, text_side: "left", image_desktop_url: null, image_mobile_url: null, alt_text: "",
    link_type: "none", link_target: "", starts_at: null, ends_at: null, active: true, sponsored: false,
  };
}
const fromRow = (row: SlideRow): SlideInput => ({
  ...row, eyebrow: row.eyebrow || "", headline: row.headline || "", subtitle: row.subtitle || "", cta_label: row.cta_label || "", link_target: row.link_target || "",
});

function preview(draft: SlideInput, altTouched: boolean): PromoSlide {
  return {
    id: draft.id || "00000000-0000-4000-8000-000000000000", slot: draft.slot_key as SlotKey, intervalMs: 6000, mode: draft.mode,
    eyebrow: draft.eyebrow || null, headline: draft.headline || "Your headline", subtitle: draft.subtitle || null, cta: draft.cta_label || null,
    bg: draft.bg_style as PromoSlide["bg"], bgImage: draft.bg_image_url, textSide: draft.text_side === "right" ? "right" : "left",
    imageDesktop: draft.image_desktop_url, imageMobile: draft.image_mobile_url,
    alt: (altTouched ? draft.alt_text : draft.alt_text || draft.headline) || "Banner preview", href: null, outbound: false, sponsored: draft.sponsored,
  };
}

function status(row: SlideRow): [string, string] {
  const now = Date.now();
  if (row.link_broken) return ["Link broken", "badge-warning"];
  if (!row.active) return ["Off", "badge-neutral"];
  if (row.ends_at && Date.parse(row.ends_at) <= now) return ["Ended", "badge-neutral"];
  if (row.starts_at && Date.parse(row.starts_at) > now) return ["Scheduled", "badge-primary"];
  return row.live ? ["Live", "badge-success"] : ["Not shown", "badge-neutral"];
}

function Counter({ value, max }: { value: string; max: number }) {
  return <small className={`char-count${value.length > max ? " over" : ""}`} aria-live="polite">{value.length}/{max}</small>;
}

function LinkPicker({ draft, set, families, dealsOn, label }: { draft: SlideInput; set: (patch: Partial<SlideInput>) => void; families: Family[]; dealsOn: boolean; label: string | null }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Target[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(label);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const searchable = ["store", "product", "konnect_store"].includes(draft.link_type);
  const search = () => start(async () => {
    setError(null);
    const found = await searchTargets(draft.link_type, q);
    if (found.ok) setResults(found.results); else setError(found.error);
  });
  return (
    <fieldset className="banner-fieldset">
      <legend>Link</legend>
      <label>Where the slide goes
        <select className="input" value={draft.link_type} onChange={(e) => { set({ link_type: e.target.value, link_target: "" }); setResults(null); setChosen(null); }}>
          {LINKS.map(([value, text]) => <option key={value} value={value} disabled={value === "deals" && !dealsOn}>{text}{value === "deals" && !dealsOn ? " (Deals page is off)" : ""}</option>)}
        </select>
      </label>
      {searchable ? (
        <div className="banner-picker">
          <div className="banner-picker-search">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }}
              placeholder="Search by name" aria-label="Search for the link target" />
            <button type="button" className="btn btn-outline btn-sm" onClick={search} disabled={busy}>Search</button>
          </div>
          {draft.link_target ? <p className="muted">Chosen: <strong>{chosen || draft.link_target}</strong></p> : <p className="muted">Pick one from the search results.</p>}
          {results ? (
            results.length ? (
              <ul className="banner-results">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" className={`btn btn-ghost btn-sm${r.id === draft.link_target ? " selected" : ""}`} aria-pressed={r.id === draft.link_target}
                      onClick={() => { set({ link_target: r.id }); setChosen(r.label); }}>
                      {r.label}{r.detail ? <small> · {r.detail}</small> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Nothing found.</p>
          ) : null}
          {error ? <p className="form-error" role="alert">{errorText(error)}</p> : null}
        </div>
      ) : null}
      {draft.link_type === "category" ? (
        <label>Category
          <select className="input" value={draft.link_target} onChange={(e) => set({ link_target: e.target.value })}>
            <option value="">Choose…</option>
            {families.map((f) => <option key={f.slug} value={f.slug}>{f.name}</option>)}
          </select>
        </label>
      ) : null}
      {draft.link_type === "path" ? (
        <label>Page on this site<input className="input" value={draft.link_target} onChange={(e) => set({ link_target: e.target.value })} placeholder="/stores" maxLength={200} /></label>
      ) : null}
      {draft.link_type === "external" ? (
        <label>Outside website (https only; counted and tagged through Munshi&rsquo;s /go/ link)
          <input className="input" type="url" value={draft.link_target} onChange={(e) => set({ link_target: e.target.value })} placeholder="https://" maxLength={500} />
        </label>
      ) : null}
      {draft.link_type === "konnect_store" ? <p className="muted">Opens the partner&rsquo;s own website through Munshi&rsquo;s counted /go/ link.</p> : null}
    </fieldset>
  );
}

function Editor({ draft: initial, slotLabel, families, dealsOn, label, onClose }: {
  draft: SlideInput; slotLabel: string; families: Family[]; dealsOn: boolean; label: string | null; onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [altTouched, setAltTouched] = useState(Boolean(initial.id && initial.mode === "designed" && initial.alt_text && initial.alt_text !== initial.headline));
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  const set = (patch: Partial<SlideInput>) => setDraft((d) => ({ ...d, ...patch }));
  const main = MAIN.has(draft.slot_key);
  const view = preview(draft, altTouched);
  const square = main && Boolean(draft.image_mobile_url) && draft.mode === "image";
  const save = () => start(async () => {
    setError(null);
    const result = await saveSlide({ ...draft, alt_text: draft.mode === "designed" && !altTouched ? draft.headline : draft.alt_text });
    if (!result.ok) { setError(result.error); return; }
    onClose();
    router.refresh();
  });
  const text = (field: keyof typeof LIMITS, labelText: string, placeholder = "") => (
    <label>{labelText} <Counter value={String(draft[field] || "")} max={LIMITS[field]} />
      <input className="input" value={String(draft[field] || "")} maxLength={LIMITS[field]} placeholder={placeholder}
        onChange={(e) => set({ [field]: e.target.value } as Partial<SlideInput>)} />
    </label>
  );
  return (
    <section className="dashboard-card banner-editor" aria-label="Slide editor">
      <h3>{draft.id ? "Edit slide" : "New slide"} · {slotLabel}</h3>
      <div className="banner-editor-grid">
        <div className="banner-editor-form">
          <fieldset className="banner-fieldset">
            <legend>Kind of slide</legend>
            <label className="inline"><input type="radio" name="mode" checked={draft.mode === "designed"} onChange={() => set({ mode: "designed" })} /> Designed (text drawn by the site)</label>
            <label className="inline"><input type="radio" name="mode" checked={draft.mode === "image"} onChange={() => set({ mode: "image" })} /> Picture</label>
          </fieldset>
          {text("title_internal", "Internal name (admins only)", "Winter chargers, week 1")}
          {draft.mode === "designed" ? (
            <>
              {text("eyebrow", "Small label", "LIMITED TIME")}
              {text("headline", "Headline")}
              {text("subtitle", "Subtitle")}
              {text("cta_label", "Button text", "Shop now")}
              <div className="banner-row">
                <label>Background<select className="input" value={draft.bg_style} onChange={(e) => set({ bg_style: e.target.value })}>{BG.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
                <label>Text side<select className="input" value={draft.text_side} onChange={(e) => set({ text_side: e.target.value })}><option value="left">Left</option><option value="right">Right</option></select></label>
              </div>
              <ImageUpload key={`bg-${draft.id}`} purpose={main ? "promo_main" : "promo_side"} label="Background picture (optional)" initial={draft.bg_image_url}
                onChange={(url) => set({ bg_image_url: url })} note="Shown behind a dark overlay so the text stays readable." />
            </>
          ) : (
            <>
              <ImageUpload key={`d-${draft.id}`} purpose={main ? "promo_main" : "promo_side"} label="Desktop picture" initial={draft.image_desktop_url} safeZone
                onChange={(url) => set({ image_desktop_url: url })} removable={false} />
              {main ? (
                <ImageUpload key={`m-${draft.id}`} purpose="promo_mobile" label="Phone picture (optional)" initial={draft.image_mobile_url} safeZone
                  onChange={(url) => set({ image_mobile_url: url })} note="Without one, phones show the desktop picture cropped to the centre." />
              ) : <p className="muted">Side slots use the desktop picture on phones too.</p>}
            </>
          )}
          <label>Alt text (read by screen readers) <Counter value={draft.mode === "designed" && !altTouched ? draft.headline : draft.alt_text} max={LIMITS.alt_text} />
            <input className="input" maxLength={LIMITS.alt_text} value={draft.mode === "designed" && !altTouched ? draft.headline : draft.alt_text}
              onChange={(e) => { setAltTouched(true); set({ alt_text: e.target.value }); }} />
            {draft.mode === "designed" && !altTouched ? <small className="muted">Follows the headline until you change it.</small> : null}
          </label>
          <LinkPicker draft={draft} set={set} families={families} dealsOn={dealsOn} label={label} />
          <fieldset className="banner-fieldset">
            <legend>Schedule (Pakistan time; empty = no limit)</legend>
            <div className="banner-row">
              <label>Starts<input className="input" type="datetime-local" value={toLocal(draft.starts_at)} onChange={(e) => set({ starts_at: fromLocal(e.target.value) })} /></label>
              <label>Ends<input className="input" type="datetime-local" value={toLocal(draft.ends_at)} onChange={(e) => set({ ends_at: fromLocal(e.target.value) })} /></label>
            </div>
          </fieldset>
          <label className="inline"><input type="checkbox" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} /> Active</label>
          <label className="inline"><input type="checkbox" checked={draft.sponsored} onChange={(e) => set({ sponsored: e.target.checked })} /> Sponsored (shows a small &ldquo;Sponsored&rdquo; label)</label>
          <div className="banner-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save slide"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={busy}>Cancel</button>
          </div>
          {error ? <p className="form-error" role="alert">{errorText(error)}</p> : null}
        </div>
        <div className="banner-preview" aria-label="Live preview">
          <p className="muted">Live preview, drawn with the homepage&rsquo;s banner component.</p>
          <p className="banner-preview-label">Desktop</p>
          <PromoCarousel slides={[view]} label="Preview, desktop" ratio={main ? "2 / 1" : "80 / 38"} variant="desktop" preview />
          <p className="banner-preview-label">Phone</p>
          <div className="banner-preview-phone">
            <PromoCarousel slides={[view]} label="Preview, phone" ratio={square ? "1 / 1" : main ? "2 / 1" : "80 / 38"} variant="phone" preview />
          </div>
        </div>
      </div>
    </section>
  );
}

function SlotCard({ slot, slides, data, families, openId }: { slot: BannerData["slots"][number]; slides: SlideRow[]; data: BannerData; families: Family[]; openId?: string }) {
  const router = useRouter();
  const [order, setOrder] = useState(slides.map((s) => s.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ draft: SlideInput; label: string | null } | null>(() => {
    const open = slides.find((s) => s.id === openId);
    return open ? { draft: fromRow(open), label: open.target_label } : null;
  });
  const [enabled, setEnabled] = useState(slot.enabled);
  const [seconds, setSeconds] = useState(slot.interval_ms ? String(slot.interval_ms / 1000) : "");
  const [message, setMessage] = useState<{ error?: string; ok?: string } | null>(null);
  const [busy, start] = useTransition();
  const byId = new Map(slides.map((s) => [s.id, s]));
  const ordered = order.map((id) => byId.get(id)).filter((s): s is SlideRow => Boolean(s));
  const changed = ordered.map((s) => s.id).join() !== slides.map((s) => s.id).join();

  const run = (work: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => {
    setMessage(null);
    const result = await work();
    if (!result.ok) setMessage({ error: result.error });
    else { setMessage({ ok }); router.refresh(); }
  });
  const move = (id: string, by: number) => setOrder((list) => {
    const i = list.indexOf(id); const j = i + by;
    if (i < 0 || j < 0 || j >= list.length) return list;
    const next = [...list]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const onDrop = (event: DragEvent, target: string) => {
    event.preventDefault();
    if (!dragging || dragging === target) return;
    setOrder((list) => { const next = list.filter((id) => id !== dragging); next.splice(next.indexOf(target), 0, dragging); return next; });
    setDragging(null);
  };
  const defaultSeconds = data.settings.promo_default_interval_ms / 1000;

  return (
    <section className="dashboard-card banner-slot">
      <div className="banner-slot-head">
        <h2>{slot.label}</h2>
        <span className={`badge ${slot.live ? "badge-success" : "badge-neutral"}`}>{slot.live} live</span>
      </div>
      <div className="banner-row banner-slot-settings">
        <label className="inline"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Slot on</label>
        <label>Seconds per slide (3-20)
          <input className="input" type="number" min={3} max={20} step={0.5} value={seconds} placeholder={`${defaultSeconds} (default)`} onChange={(e) => setSeconds(e.target.value)} />
        </label>
        <button type="button" className="btn btn-outline btn-sm" disabled={busy}
          onClick={() => run(() => saveSlot(slot.key, enabled, seconds === "" ? null : Number(seconds)), "Slot saved.")}>Save slot</button>
      </div>
      {ordered.length ? (
        <ol className="banner-list">
          {ordered.map((row, i) => {
            const [text, tone] = status(row);
            return (
              <li key={row.id} draggable onDragStart={() => setDragging(row.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, row.id)}
                className={dragging === row.id ? "dragging" : undefined}>
                <span className="banner-grip" aria-hidden="true">⋮⋮</span>
                <div className="banner-list-main">
                  <strong>{row.title_internal}</strong>
                  <span className="banner-badges">
                    <span className={`badge ${tone}`}>{text}</span>
                    <span className="badge badge-neutral">{row.mode === "image" ? "Picture" : "Designed"}</span>
                    {row.sponsored ? <span className="badge badge-neutral">Sponsored</span> : null}
                  </span>
                  <small className="muted">
                    {LINKS.find(([v]) => v === row.link_type)?.[1]}{row.target_label ? `: ${row.target_label}` : row.link_type === "path" || row.link_type === "external" || row.link_type === "category" ? `: ${row.link_target}` : ""}
                    {row.starts_at || row.ends_at ? ` · ${row.starts_at ? new Date(row.starts_at).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" }) : "now"} – ${row.ends_at ? new Date(row.ends_at).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" }) : "no end"}` : ""}
                  </small>
                  <small className="muted">
                    7 days: {row.stats.views_7} views, {row.stats.clicks_7} clicks ({pct(row.stats.clicks_7, row.stats.views_7)}) · 30 days: {row.stats.views_30} views, {row.stats.clicks_30} clicks ({pct(row.stats.clicks_30, row.stats.views_30)})
                  </small>
                </div>
                <div className="banner-list-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(row.id, -1)} disabled={i === 0} aria-label={`Move ${row.title_internal} up`}>↑</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(row.id, 1)} disabled={i === ordered.length - 1} aria-label={`Move ${row.title_internal} down`}>↓</button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing({ draft: fromRow(row), label: row.target_label })}>Edit</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
                    onClick={() => run(() => slideAction(row.id, row.active ? "deactivate" : "activate"), row.active ? "Switched off." : "Switched on.")}>{row.active ? "Deactivate" : "Activate"}</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => slideAction(row.id, "duplicate"), "Copied (switched off).")}>Duplicate</button>
                  <button type="button" className="btn btn-ghost btn-sm danger" disabled={busy}
                    onClick={() => { if (window.confirm(`Delete "${row.title_internal}"? This can't be undone.`)) run(() => slideAction(row.id, "delete"), "Deleted."); }}>Delete</button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="muted">No slides in this slot.</p>}
      <div className="banner-actions">
        {changed ? <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => reorderSlides(slot.key, order), "Order saved.")}>Save order</button> : null}
        {!editing ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing({ draft: blank(slot.key), label: null })}>Add slide</button> : null}
      </div>
      {message?.error ? <p className="form-error" role="alert">{errorText(message.error)}</p> : null}
      {message?.ok ? <p className="muted" role="status">{message.ok}</p> : null}
      {editing ? (
        <Editor key={editing.draft.id || "new"} draft={editing.draft} label={editing.label} slotLabel={slot.label} families={families}
          dealsOn={data.settings.deals_page_enabled} onClose={() => setEditing(null)} />
      ) : null}
    </section>
  );
}

/** `openId`: a slide whose editor starts open (the development preview's screenshots). */
export default function BannerAdmin({ data, families, openId }: { data: BannerData; families: Family[]; openId?: string }) {
  return (
    <>
      <section className="dashboard-card banner-notes">
        <h2>Before you add a slide</h2>
        <ul>
          <li>Keep text short: a headline people read in a second.</li>
          <li>No outside company&rsquo;s logo or name unless it is a real partner who has agreed.</li>
          <li>Use pictures with plain or dark backgrounds; keep picture text inside the middle 80%.</li>
          <li>Sizes: main 1600 × 800 (phone 1080 × 1080, optional); side 800 × 380.</li>
        </ul>
        <p className="muted">Changes show on the homepage at once. A slide whose store, product or website stops working is hidden and marked &ldquo;Link broken&rdquo;.</p>
      </section>
      {[...data.slots].sort((a, b) => SLOT_ORDER.indexOf(a.key) - SLOT_ORDER.indexOf(b.key)).map((slot) => (
        <SlotCard key={`${slot.key}-${data.slides.filter((s) => s.slot_key === slot.key).map((s) => `${s.id}${s.sort}`).join()}`} slot={slot}
          slides={data.slides.filter((s) => s.slot_key === slot.key)} data={data} families={families} openId={openId} />
      ))}
    </>
  );
}
