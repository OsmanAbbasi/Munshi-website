"use client";
// The Studio template editor (and the "Custom" form of a batch). A live preview drawn by the browser on
// a sample product picture: drag the logo and text items, resize them with the corner handle (or the arrow keys and
// + / - on a selected item), and set the background, product size and shadow, colours and fonts. Logos, frames and
// background pictures are uploaded with the shared picture upload flow into the store's own store-brand folder. "Check with
// Studio" asks Studio to draw the exact picture, shown next to the browser's. Saving makes a new template version.
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { finishMediaUpload, startMediaUpload } from "../../media-actions";
import { studioAssetAdd, studioPreview, studioTemplateGet, studioTemplateRestore, studioTemplateSave } from "../../seller/dashboard/studio-actions";
import { waitForRequest } from "./waitFor";
import { prepareImage, uploadWithProgress } from "../../../lib/media/resize";
import { MEDIA_ERRORS, MEDIA_SPECS, sizeHint, type MediaPurpose } from "../../../lib/media/specs";
import { errorText } from "../../../lib/accounts/text";
import {
  BACKGROUNDS, BACKGROUND_NAMES, CANVASES, CUTOUT_MODES, FONTS, FONT_NAMES, MAX_TEXTS, POSITIONS, POSITION_NAMES, STUDIO_ERRORS, STUDIO_TEXT,
  anchorStyle, newText, opsSummary, productBox, warningText, type Position, type Sample, type StudioAsset, type StudioOps, type StudioText, type TemplateVersion,
} from "../../../lib/studio/model";

const message = (code: string) => STUDIO_ERRORS[code] || MEDIA_ERRORS[code] || errorText(code);
const URDU = /[؀-ۿ]/;
const fontFamily = (t: StudioText) => {
  const font = t.font === "auto" ? (URDU.test(t.content) ? "nastaliq" : "sans") : t.font;
  return font === "nastaliq" ? "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif" : font === "naskh" ? "'Noto Naskh Arabic', serif" : "'Noto Sans', system-ui, sans-serif";
};
// Munshi's neutral sample (used when the store has no product pictures yet, and by Studio when none is chosen).
const NEUTRAL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#e9ece6"/><rect x="250" y="210" width="260" height="380" rx="30" fill="#4f7a6a"/><path d="M510 300h40a60 60 0 0 1 0 200h-40" fill="none" stroke="#4f7a6a" stroke-width="34"/><ellipse cx="380" cy="600" rx="150" ry="18" fill="#000" opacity=".12"/></svg>')}`;

type Check = { state: "idle" } | { state: "waiting"; note: string } | { state: "done"; url: string | null; warnings: string[] } | { state: "error"; error: string };
type Drag = { kind: "move" | "size"; target: "logo" | number; rect: DOMRect; dx: number; dy: number; startX: number; start: number } | null;

function AssetUpload({ kind, onAdded }: { kind: "logo" | "frame" | "background"; onAdded: (asset: StudioAsset) => void }) {
  const purpose = `studio_${kind}` as MediaPurpose;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    try {
      if (!supabaseUrl || !anonKey) throw new Error("not_configured");
      setBusy("Preparing…");
      const prepared = await prepareImage(file, MEDIA_SPECS[purpose]);
      if (!prepared.ok) throw new Error(prepared.error);
      const ticket = await startMediaUpload(purpose, prepared.type, prepared.blob.size);
      if (!ticket.ok) throw new Error(ticket.error);
      const target = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/upload/sign/seller-uploads/${ticket.path}?token=${encodeURIComponent(ticket.token)}`;
      const sent = await uploadWithProgress(target, anonKey, prepared.blob, (p) => setBusy(`Uploading… ${p}%`));
      if (!sent) throw new Error("upload_failed");
      setBusy("Checking…");
      const done = await finishMediaUpload(ticket.upload_id);
      if (!done.ok) throw new Error(done.error);
      const added = await studioAssetAdd(ticket.upload_id);
      if (!added.ok) throw new Error(added.error);
      onAdded({ id: added.data.id, kind, url: added.data.url, created_at: new Date().toISOString() });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "unavailable");
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <span className="studio-asset-upload">
      <input ref={input} type="file" accept="image/png,image/webp,image/jpeg" className="visually-hidden" aria-label={`Upload a ${kind} picture`} onChange={(e) => upload(e.target.files?.[0])} disabled={Boolean(busy)} />
      <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()} disabled={Boolean(busy)}>{busy || `Upload a ${kind}`}</button>
      <small className="muted">{sizeHint(MEDIA_SPECS[purpose])}</small>
      {error ? <span className="form-error" role="alert">{message(error)}</span> : null}
    </span>
  );
}

function AssetChoice({ kind, assets, value, onChange, onAdded, optional = true }: { kind: "logo" | "frame" | "background"; assets: StudioAsset[]; value: string | null; onChange: (id: string | null) => void; onAdded: (a: StudioAsset) => void; optional?: boolean }) {
  const mine = assets.filter((a) => a.kind === kind);
  return (
    <div className="studio-assets">
      <div className="studio-asset-row" role="radiogroup" aria-label={`Choose a ${kind}`}>
        {optional ? <button type="button" role="radio" aria-checked={!value} className={!value ? "studio-asset selected" : "studio-asset"} onClick={() => onChange(null)}>None</button> : null}
        {mine.map((a) => (
          <button type="button" role="radio" aria-checked={value === a.id} key={a.id} className={value === a.id ? "studio-asset selected" : "studio-asset"} onClick={() => onChange(a.id)} title={a.url ? undefined : "Saved on WhatsApp"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.url ? <img src={a.url} alt={`Your ${kind}`} /> : <span>Saved on WhatsApp</span>}
          </button>
        ))}
      </div>
      <AssetUpload kind={kind} onAdded={(a) => { onAdded(a); onChange(a.id); }} />
    </div>
  );
}

export default function TemplateEditor({ mode = "template", initial, assets: initialAssets, samples, versions = [], activeVersion = null, storeName = "", onChange, initialCheck = null }: {
  mode?: "template" | "custom";
  initial: StudioOps; assets: StudioAsset[]; samples: Sample[]; versions?: TemplateVersion[]; activeVersion?: number | null; storeName?: string;
  onChange?: (ops: StudioOps) => void;
  /** Development preview only: a finished "Check with Studio" picture. */
  initialCheck?: { url: string; warnings: string[] } | null;
}) {
  const [ops, setOpsState] = useState<StudioOps>(initial);
  const [assets, setAssets] = useState<StudioAsset[]>(initialAssets);
  const [selected, setSelected] = useState<"logo" | number | null>(null);
  const [sample, setSample] = useState<number>(samples.length ? 0 : -1);
  const [photo, setPhoto] = useState<{ width: number; height: number } | null>(null);
  const [logoAspect, setLogoAspect] = useState(1);
  const [check, setCheck] = useState<Check>(initialCheck ? { state: "done", ...initialCheck } : { state: "idle" });
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>(null);

  const setOps = (next: StudioOps) => { setOpsState(next); onChange?.(next); setSaved(null); };
  const update = (change: (o: StudioOps) => StudioOps) => setOps(change(structuredClone(ops)));
  const W = ops.canvas.w; const H = ops.canvas.h;
  const cut = CUTOUT_MODES.includes(ops.background.mode);
  const asset = (id: string | null | undefined) => assets.find((a) => a.id === id) || null;
  const backgroundAsset = ops.background.mode === "image" || ops.background.mode === "cutout_image"
    ? asset(ops.background.asset_id) || (ops.background.mode === "cutout_image" ? assets.find((a) => a.kind === "background") || null : null) : null;
  const sampleUrl = sample >= 0 && samples[sample] ? samples[sample].url : NEUTRAL;
  const edge = (pct: number) => Math.max(pct, ops.frame ? 5.5 : 0);
  const shown = (text: string) => text.replaceAll("{store_name}", storeName || "Your store").replaceAll("{phone}", "").trim();

  // ---- Dragging and resizing (pointer), moving and sizing (keyboard) ----
  const startDrag = (event: PointerEvent, target: "logo" | number, kind: "move" | "size") => {
    if (!stage.current) return;
    event.preventDefault(); event.stopPropagation();
    setSelected(target);
    const rect = stage.current.getBoundingClientRect();
    const element = (event.currentTarget as HTMLElement).closest("[data-item]") as HTMLElement | null;
    const box = element?.getBoundingClientRect();
    const start = target === "logo" ? ops.logo?.size_pct ?? 18 : ops.texts[target]?.size ?? 48;
    drag.current = { kind, target, rect, startX: event.clientX, start,
      dx: box ? event.clientX - (box.left + box.width / 2) : 0, dy: box ? event.clientY - (box.top + box.height / 2) : 0 };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (d.kind === "move") {
      const x = Math.min(100, Math.max(0, ((event.clientX - d.dx - d.rect.left) / d.rect.width) * 100));
      const y = Math.min(100, Math.max(0, ((event.clientY - d.dy - d.rect.top) / d.rect.height) * 100));
      place(d.target, { position: "custom", x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 });
    } else {
      const change = ((event.clientX - d.startX) / d.rect.width) * 100;
      resize(d.target, d.target === "logo" ? d.start + change * 2 : d.start + (change / 100) * W * 0.6);
    }
  };
  const endDrag = () => { drag.current = null; };
  const place = (target: "logo" | number, at: { position: Position; x?: number; y?: number }) => update((o) => {
    if (target === "logo" && o.logo) o.logo = { ...o.logo, ...at };
    if (typeof target === "number" && o.texts[target]) o.texts[target] = { ...o.texts[target], ...at };
    return o;
  });
  const resize = (target: "logo" | number, value: number) => update((o) => {
    if (target === "logo" && o.logo) o.logo.size_pct = Math.round(Math.min(60, Math.max(5, value)));
    if (typeof target === "number" && o.texts[target]) o.texts[target].size = Math.round(Math.min(200, Math.max(12, value)));
    return o;
  });
  const keys = (event: KeyboardEvent, target: "logo" | number) => {
    const item = target === "logo" ? ops.logo : ops.texts[target];
    if (!item) return;
    const step = event.shiftKey ? 5 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      event.preventDefault();
      const base = item.position === "custom" ? { x: item.x ?? 50, y: item.y ?? 50 } : { x: 50, y: 50 };
      place(target, { position: "custom", x: Math.min(100, Math.max(0, base.x + moves[event.key][0])), y: Math.min(100, Math.max(0, base.y + moves[event.key][1])) });
    } else if (event.key === "+" || event.key === "=" || event.key === "-") {
      event.preventDefault();
      const current = target === "logo" ? ops.logo!.size_pct : ops.texts[target].size;
      resize(target, current + (event.key === "-" ? -1 : 1) * (target === "logo" ? 1 : 4));
    }
  };

  // ---- Studio ----
  async function checkWithStudio() {
    setCheck({ state: "waiting", note: "Asking Studio…" });
    const choice = sample >= 0 && samples[sample] ? { source: "product", product_id: samples[sample].product_id, index: 0 } : null;
    const queued = await studioPreview(ops, choice);
    if (!queued.ok) return setCheck({ state: "error", error: queued.error });
    if (!queued.data.allowed || !queued.data.request_id) return setCheck({ state: "error", error: queued.data.reason || "unavailable" });
    const result = await waitForRequest(queued.data.request_id, { onUpdate: (v) => setCheck({ state: "waiting", note: v.status === "running" ? "Studio is drawing your picture…" : "Waiting for Studio…" }) });
    if (!result.ok) return setCheck({ state: "error", error: result.error });
    if (result.data.status === "failed") return setCheck({ state: "error", error: result.data.error || "unavailable" });
    setCheck({ state: "done", url: result.data.url || null, warnings: result.data.warnings || [] });
  }
  async function save() {
    setBusy(true); setError(null);
    const result = await studioTemplateSave(ops);
    setBusy(false);
    if (result.ok) setSaved(`Saved as version ${result.data.version}. New Studio pictures use it.`); else setError(result.error);
  }
  async function loadVersion(v: TemplateVersion, restore: boolean) {
    setBusy(true); setError(null);
    const result = restore ? await studioTemplateRestore(v.id) : await studioTemplateGet(v.id);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setOpsState(result.data.settings);
    setSaved(restore ? `Version ${v.version} restored as version ${result.data.version}.` : `Version ${v.version} loaded: save it to use it.`);
  }

  // ---- Preview layers ----
  const background: CSSProperties = ops.background.mode === "color" || ops.background.mode === "cutout_color" ? { background: ops.background.color }
    : backgroundAsset?.url ? { backgroundImage: `url("${backgroundAsset.url}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : ops.background.mode === "generated" ? { background: "radial-gradient(circle at 50% 35%, #f6efe2, #d9cbb3)" } : { background: "#ffffff" };
  const box = productBox(ops, photo);
  const logo = ops.logo;
  const logoUrl = logo ? asset(logo.asset_id)?.url : null;
  const frameUrl = ops.frame ? asset(ops.frame.asset_id)?.url : null;
  const units = (px: number) => `${(px / W) * 100}cqw`;

  const preview = (
    <div className="studio-stage-wrap">
      <div ref={stage} className="studio-stage" style={{ aspectRatio: `${W} / ${H}` }} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerDown={() => setSelected(null)}>
        <div className="studio-layer" style={background} aria-hidden="true">
          {ops.background.mode === "keep" ? <div className="studio-layer studio-keep" style={{ backgroundImage: `url("${sampleUrl}")` }} /> : null}
          {ops.background.mode === "generated" ? <span className="studio-stage-note">AI scene (made by Studio)</span> : null}
        </div>
        {cut && ops.product.shadow ? <span className="studio-shadow" style={{ left: `${box.left + box.width * 0.07}%`, width: `${box.width * 0.86}%`, top: `${box.top + box.height - 2}%` }} aria-hidden="true" /> : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={cut ? "studio-product cut" : "studio-product"} src={sampleUrl} alt="Sample product" style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
          onLoad={(e) => setPhoto({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} draggable={false} />
        {logo ? (
          <div data-item className={`studio-item${selected === "logo" ? " selected" : ""}${logo.position === "auto" ? " auto" : ""}`} tabIndex={0} role="button"
            aria-label={`Logo, ${POSITION_NAMES[logo.position]}, ${logo.size_pct}% wide. Drag to move, arrow keys to move, plus and minus to resize.`}
            style={{ ...anchorStyle(logo, edge(logo.margin_pct), W / H), width: `${logo.size_pct}%`, aspectRatio: String(logoAspect), opacity: logo.opacity }}
            onPointerDown={(e) => startDrag(e, "logo", "move")} onKeyDown={(e) => keys(e, "logo")} onFocus={() => setSelected("logo")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logoUrl ? <img src={logoUrl} alt="" draggable={false} onLoad={(e) => setLogoAspect(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} /> : <span className="studio-logo-empty">Logo</span>}
            {selected === "logo" ? <span className="studio-handle" onPointerDown={(e) => startDrag(e, "logo", "size")} aria-hidden="true" /> : null}
          </div>
        ) : null}
        {ops.texts.map((t, i) => (
          <div key={i} data-item className={`studio-item studio-text${selected === i ? " selected" : ""}${t.position === "auto" ? " auto" : ""}`} tabIndex={0} role="button"
            aria-label={`Text ${i + 1}, ${POSITION_NAMES[t.position]}, size ${t.size}. Drag to move, arrow keys to move, plus and minus to resize.`}
            style={{ ...anchorStyle(t, edge(t.margin_pct), W / H), fontSize: units(t.size), color: t.color, fontFamily: fontFamily(t), fontWeight: t.bold ? 700 : 400,
              ...(t.pill ? { background: `color-mix(in srgb, ${t.pill.color} ${Math.round(t.pill.opacity * 100)}%, transparent)`, padding: `${units(t.size * 0.22)} ${units(t.size * 0.45)}`, borderRadius: units(t.size * 0.6) } : {}) }}
            onPointerDown={(e) => startDrag(e, i, "move")} onKeyDown={(e) => keys(e, i)} onFocus={() => setSelected(i)}>
            <span dir="auto">{shown(t.content) || " "}</span>
            {selected === i ? <span className="studio-handle" onPointerDown={(e) => startDrag(e, i, "size")} aria-hidden="true" /> : null}
          </div>
        ))}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {frameUrl ? <img className="studio-frame" src={frameUrl} alt="" aria-hidden="true" draggable={false} /> : ops.frame ? <span className="studio-frame-empty" aria-hidden="true" /> : null}
      </div>
      <p className="muted studio-small">{STUDIO_TEXT.browserNote}{cut ? " Studio removes the background; here the whole sample photo is shown at the product's size." : ""}</p>
    </div>
  );

  const textControls = (t: StudioText, i: number) => (
    <fieldset key={i} className={`studio-text-controls${selected === i ? " selected" : ""}`} onFocus={() => setSelected(i)}>
      <legend>Text {i + 1}</legend>
      <label className="field-block"><span>Words</span>
        <input className="input" dir="auto" value={t.content} maxLength={120} onChange={(e) => update((o) => { o.texts[i].content = e.target.value; return o; })} />
      </label>
      <div className="studio-field-row">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((o) => { o.texts[i].content = `${o.texts[i].content} {store_name}`.trim(); return o; })}>Add store name</button>
        <label>Place <select className="input" value={t.position} onChange={(e) => place(i, { position: e.target.value as Position, x: t.x, y: t.y })}>{POSITIONS.map((p) => <option key={p} value={p}>{POSITION_NAMES[p]}</option>)}</select></label>
      </div>
      <div className="studio-field-row">
        <label>Size <input type="range" min={12} max={200} value={t.size} onChange={(e) => resize(i, Number(e.target.value))} /> <output>{t.size}</output></label>
        <label>Colour <input type="color" value={t.color} onChange={(e) => update((o) => { o.texts[i].color = e.target.value; return o; })} /></label>
      </div>
      <div className="studio-field-row">
        <label>Font <select className="input" value={t.font} onChange={(e) => update((o) => { o.texts[i].font = e.target.value as StudioText["font"]; return o; })}>{FONTS.map((f) => <option key={f} value={f}>{FONT_NAMES[f]}</option>)}</select></label>
        <label className="studio-check-label"><input type="checkbox" checked={t.bold} onChange={(e) => update((o) => { o.texts[i].bold = e.target.checked; return o; })} /> Bold</label>
      </div>
      <div className="studio-field-row">
        <label className="studio-check-label"><input type="checkbox" checked={Boolean(t.pill)} onChange={(e) => update((o) => { o.texts[i].pill = e.target.checked ? { color: "#ffffff", opacity: 0.85 } : null; return o; })} /> Rounded background</label>
        {t.pill ? <label>Background <input type="color" value={t.pill.color} onChange={(e) => update((o) => { o.texts[i].pill = { ...o.texts[i].pill!, color: e.target.value }; return o; })} /></label> : null}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); update((o) => { o.texts.splice(i, 1); return o; }); }}>Remove text {i + 1}</button>
    </fieldset>
  );

  const studioCheck = (
    <div className="studio-check-panel" aria-live="polite">
      <h3>Studio&apos;s picture</h3>
      {check.state === "idle" ? <p className="muted">Press &quot;Check with Studio&quot; to see the exact picture Studio makes with these settings (no limit is used, except a background removal for a new sample).</p> : null}
      {check.state === "waiting" ? <p role="status" className="studio-waiting">{check.note}</p> : null}
      {check.state === "error" ? <p className="form-error" role="alert">{message(check.error)}</p> : null}
      {check.state === "done" ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {check.url ? <img className="studio-check-image" src={check.url} alt="Studio's picture with these settings" /> : <p className="muted">The picture has expired; check again.</p>}
          {check.warnings.length ? <ul className="studio-warnings">{check.warnings.map((w) => <li key={w}>{warningText(w)}</li>)}</ul> : <p className="muted">No problems.</p>}
        </>
      ) : null}
      <button type="button" className="btn btn-outline btn-sm" onClick={checkWithStudio} disabled={check.state === "waiting"}>Check with Studio</button>
    </div>
  );

  return (
    <div className="studio-editor">
      <div className="studio-editor-previews">
        <div>
          <h3>Browser preview</h3>
          {preview}
        </div>
        {studioCheck}
      </div>
      <div className="studio-editor-controls">
        <fieldset>
          <legend>Sample picture</legend>
          <div className="studio-asset-row" role="radiogroup" aria-label="Sample picture">
            {samples.slice(0, 8).map((s, i) => (
              <button type="button" role="radio" aria-checked={sample === i} key={s.product_id} className={sample === i ? "studio-asset selected" : "studio-asset"} onClick={() => { setSample(i); setPhoto(null); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt={s.name} />
              </button>
            ))}
            <button type="button" role="radio" aria-checked={sample < 0} className={sample < 0 ? "studio-asset selected" : "studio-asset"} onClick={() => { setSample(-1); setPhoto(null); }}>Munshi&apos;s sample</button>
          </div>
        </fieldset>
        <fieldset>
          <legend>Picture</legend>
          <div className="studio-field-row">
            <label>Size <select className="input" value={`${W}x${H}`} onChange={(e) => { const [w, h] = e.target.value.split("x").map(Number); update((o) => { o.canvas = { ...o.canvas, w, h }; return o; }); }}>
              {CANVASES.map((c) => <option key={c.name} value={`${c.w}x${c.h}`}>{c.name}</option>)}
              {!CANVASES.some((c) => c.w === W && c.h === H) ? <option value={`${W}x${H}`}>{W} × {H}</option> : null}
            </select></label>
            <label>File <select className="input" value={ops.canvas.format} onChange={(e) => update((o) => { o.canvas.format = e.target.value as StudioOps["canvas"]["format"]; return o; })}>
              <option value="webp">WebP (small, for listings)</option><option value="jpeg">JPEG</option><option value="png">PNG</option>
            </select></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Background</legend>
          <label className="field-block"><span>Background</span>
            <select className="input" value={ops.background.mode} onChange={(e) => update((o) => { o.background = { ...o.background, mode: e.target.value as StudioOps["background"]["mode"] }; if (o.background.mode === "generated" && !o.background.scene_prompt) o.background.scene_prompt = ""; return o; })}>
              {BACKGROUNDS.map((b) => <option key={b} value={b}>{BACKGROUND_NAMES[b]}</option>)}
            </select>
          </label>
          {cut ? <p className="muted studio-small">Each picture uses one background removal (and an AI scene uses one AI picture per description).</p> : null}
          {ops.background.mode === "color" || ops.background.mode === "cutout_color" ? <label>Colour <input type="color" value={ops.background.color} onChange={(e) => update((o) => { o.background.color = e.target.value; return o; })} /></label> : null}
          {ops.background.mode === "image" || ops.background.mode === "cutout_image" ? (
            <AssetChoice kind="background" assets={assets} value={ops.background.asset_id || null} optional={ops.background.mode === "cutout_image"}
              onChange={(id) => update((o) => { o.background.asset_id = id; return o; })} onAdded={(a) => setAssets((list) => [a, ...list])} />
          ) : null}
          {ops.background.mode === "generated" ? (
            <label className="field-block"><span>Describe the scene (no product, no text)</span>
              <input className="input" maxLength={200} placeholder="a wooden table by a sunny window" value={ops.background.scene_prompt || ""} onChange={(e) => update((o) => { o.background.scene_prompt = e.target.value; return o; })} />
            </label>
          ) : null}
        </fieldset>
        {cut ? (
          <fieldset>
            <legend>Product</legend>
            <div className="studio-field-row">
              <label>Size <input type="range" min={30} max={95} value={Math.round(ops.product.scale * 100)} onChange={(e) => update((o) => { o.product.scale = Number(e.target.value) / 100; return o; })} /> <output>{Math.round(ops.product.scale * 100)}%</output></label>
              <label>Stands <select className="input" value={ops.product.align} onChange={(e) => update((o) => { o.product.align = e.target.value === "bottom" ? "bottom" : "centre"; return o; })}><option value="centre">In the middle</option><option value="bottom">Near the bottom</option></select></label>
            </div>
            <label className="studio-check-label"><input type="checkbox" checked={ops.product.shadow} onChange={(e) => update((o) => { o.product.shadow = e.target.checked; return o; })} /> Soft shadow</label>
          </fieldset>
        ) : null}
        <fieldset>
          <legend>Logo</legend>
          <AssetChoice kind="logo" assets={assets} value={ops.logo?.asset_id || null} onAdded={(a) => setAssets((list) => [a, ...list])}
            onChange={(id) => update((o) => { o.logo = id ? { asset_id: id, position: o.logo?.position || "top-right", x: o.logo?.x, y: o.logo?.y, size_pct: o.logo?.size_pct || 18, opacity: o.logo?.opacity ?? 1, margin_pct: o.logo?.margin_pct ?? 3 } : null; return o; })} />
          {ops.logo ? (
            <>
              <div className="studio-field-row">
                <label>Place <select className="input" value={ops.logo.position} onChange={(e) => place("logo", { position: e.target.value as Position, x: ops.logo!.x, y: ops.logo!.y })}>{POSITIONS.map((p) => <option key={p} value={p}>{POSITION_NAMES[p]}</option>)}</select></label>
                <label>Size <input type="range" min={5} max={60} value={ops.logo.size_pct} onChange={(e) => resize("logo", Number(e.target.value))} /> <output>{ops.logo.size_pct}%</output></label>
              </div>
              <div className="studio-field-row">
                <label>See-through <input type="range" min={10} max={100} value={Math.round(ops.logo.opacity * 100)} onChange={(e) => update((o) => { o.logo!.opacity = Number(e.target.value) / 100; return o; })} /> <output>{Math.round(ops.logo.opacity * 100)}%</output></label>
                <label>Space from edge <input type="range" min={0} max={20} value={ops.logo.margin_pct} onChange={(e) => update((o) => { o.logo!.margin_pct = Number(e.target.value); return o; })} /> <output>{ops.logo.margin_pct}%</output></label>
              </div>
            </>
          ) : null}
        </fieldset>
        <fieldset>
          <legend>Text</legend>
          <p className="muted studio-small">{STUDIO_TEXT.mart} English and Urdu both work.</p>
          {ops.texts.map(textControls)}
          {ops.texts.length < MAX_TEXTS ? <button type="button" className="btn btn-outline btn-sm" onClick={() => { update((o) => { o.texts.push(newText(o.texts.length ? "New stock" : "{store_name}")); return o; }); setSelected(ops.texts.length); }}>Add text</button> : null}
        </fieldset>
        <fieldset>
          <legend>Frame</legend>
          <p className="muted studio-small">A see-through PNG laid over the whole picture, with a clear middle.</p>
          <AssetChoice kind="frame" assets={assets} value={ops.frame?.asset_id || null} onChange={(id) => update((o) => { o.frame = id ? { asset_id: id } : null; return o; })} onAdded={(a) => setAssets((list) => [a, ...list])} />
        </fieldset>
        <p className="muted">{opsSummary(ops)}</p>
        {error ? <p className="form-error" role="alert">{message(error)}</p> : null}
        {saved ? <p className="studio-saved" role="status">{saved}</p> : null}
        {mode === "template" ? (
          <div className="studio-actions">
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>Save as new version</button>
            <button type="button" className="btn btn-ghost" onClick={() => setOps(initial)} disabled={busy}>Undo my changes</button>
          </div>
        ) : null}
      </div>
      {mode === "template" && versions.length ? (
        <section className="studio-versions" aria-labelledby="studio-versions">
          <h3 id="studio-versions">Versions</h3>
          <ul className="plain-list">
            {versions.map((v) => (
              <li key={v.id}>
                <span>Version {v.version} · {new Date(v.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {v.created_from === "dashboard" ? "website" : v.created_from === "default" ? "Munshi" : "WhatsApp"}
                  {v.active || v.version === activeVersion ? <span className="badge badge-success">In use</span> : null}</span>
                <span className="studio-version-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => loadVersion(v, false)} disabled={busy}>Load</button>
                  {!v.active ? <button type="button" className="btn btn-outline btn-sm" onClick={() => loadVersion(v, true)} disabled={busy}>Restore</button> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
