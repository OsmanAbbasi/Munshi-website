"use client";
// "Run Studio" on the dashboard. Pictures come from uploads (one, or up to 50 at once), the store's own
// product pictures, or picture search / AI pictures (the finder below adds them here). The store picks the look (its
// template, Munshi's simple look, or custom settings drawn with the editor), confirms the count, and Studio works
// through the batch one picture at a time; the batch page shows the progress and the results.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { studioBatchCreate, studioRestore, studioUploadsStart } from "../../seller/dashboard/studio-actions";
import TemplateEditor from "./TemplateEditor";
import PictureFinder from "./PictureFinder";
import ProductPicker from "./ProductPicker";
import { prepareStudioPhoto } from "../../../lib/studio/photo";
import { uploadWithProgress } from "../../../lib/media/resize";
import { MEDIA_ERRORS } from "../../../lib/media/specs";
import { errorText } from "../../../lib/accounts/text";
import {
  DASHBOARD_MAX, DEFAULT_OPS, STUDIO_ERRORS, opsSummary,
  type BatchPicture, type FoundPicture, type Sample, type StudioAsset, type StudioOps, type UsageItem,
} from "../../../lib/studio/model";

const message = (code: string) => STUDIO_ERRORS[code] || MEDIA_ERRORS[code] || errorText(code);
const UPLOAD_GROUP = 10; // the catalogue service signs at most 10 upload links per call
type Mode = "template" | "simple" | "custom";

export default function StudioWorkspace({ usage, template, assets, samples, storeName, exempt = false, maxPictures = DASHBOARD_MAX, initialPictures = [] }: {
  usage: UsageItem[]; exempt?: boolean; template: StudioOps | null; assets: StudioAsset[]; samples: Sample[]; storeName: string;
  /** The admin's batch maximum (1 to 50). */
  maxPictures?: number;
  /** Development preview only. */
  initialPictures?: BatchPicture[];
}) {
  const router = useRouter();
  const [pictures, setPictures] = useState<BatchPicture[]>(initialPictures);
  const [mode, setMode] = useState<Mode>(template ? "template" : "simple");
  const [custom, setCustom] = useState<StudioOps>(template || DEFAULT_OPS);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const studioImages = usage.find((u) => u.key === "studio_images");
  const left = studioImages && !exempt ? Math.max(0, studioImages.limit - studioImages.used) : null;
  const max = Math.min(Math.max(Math.trunc(maxPictures) || DASHBOARD_MAX, 1), DASHBOARD_MAX);
  const room = Math.max(0, max - pictures.length);

  const add = (list: BatchPicture[]) => {
    setPictures((current) => {
      const seen = new Set(current.map((p) => (p.source === "product" ? `${p.product_id}:${p.index}` : p.path)));
      const fresh = list.filter((p) => !seen.has(p.source === "product" ? `${p.product_id}:${p.index}` : p.path));
      return [...current, ...fresh].slice(0, max);
    });
    setConfirming(false);
  };

  async function upload(chosen: FileList | null) {
    const list = Array.from(chosen || []).slice(0, room);
    if (!list.length) return;
    setError(null); setNotice(null);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    let added = 0; let refused = 0; let lastError: string | null = null;
    try {
      if (!supabaseUrl || !anonKey) throw new Error("not_configured");
      for (let start = 0; start < list.length; start += UPLOAD_GROUP) {
        const group = list.slice(start, start + UPLOAD_GROUP);
        setBusy(`Preparing photos ${start + 1}–${start + group.length} of ${list.length}…`);
        const prepared = [];
        for (const file of group) {
          const photo = await prepareStudioPhoto(file);
          if (photo.ok) prepared.push({ file, photo }); else { refused += 1; lastError = photo.error; }
        }
        if (!prepared.length) continue;
        const tickets = await studioUploadsStart(prepared.map((p) => ({ type: "image/jpeg", size: p.photo.blob.size })));
        if (!tickets.ok) throw new Error(tickets.error);
        for (let i = 0; i < prepared.length; i += 1) {
          const { file, photo } = prepared[i]; const ticket = tickets.data.uploads[i];
          const target = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/upload/sign/studio-files/${ticket.path}?token=${encodeURIComponent(ticket.token)}`;
          const sent = await uploadWithProgress(target, anonKey, photo.blob, (p) => setBusy(`Uploading photo ${start + i + 1} of ${list.length}… ${p}%`));
          if (sent) { add([{ source: "upload", path: ticket.path, preview: photo.preview, name: file.name }]); added += 1; }
          else { refused += 1; lastError = "upload_failed"; }
        }
      }
    } catch (problem) {
      lastError = problem instanceof Error ? problem.message : "unavailable";
    } finally {
      setBusy(null);
      if (files.current) files.current.value = "";
    }
    if (lastError && !added) setError(lastError);
    else if (refused) setNotice(`${added} photo${added === 1 ? "" : "s"} added; ${refused} couldn't be used (${message(lastError || "bad_picture")}).`);
    if (chosen && chosen.length > room) setNotice(`Only ${room} more picture${room === 1 ? "" : "s"} fit in one batch (${max} at most).`);
  }

  async function start() {
    setError(null); setBusy("Sending to Studio…");
    const result = await studioBatchCreate({
      pictures: pictures.map((p) => (p.source === "product" ? { source: "product", product_id: p.product_id, index: p.index } : { source: p.source, path: p.path })),
      mode, custom_ops: mode === "custom" ? custom : null,
    });
    setBusy(null); setConfirming(false);
    if (!result.ok) return setError(result.error);
    if (!result.data.allowed || !result.data.batch_id) return setError(result.data.reason || "unavailable");
    router.push(`/seller/dashboard/studio/batches/${result.data.batch_id}`);
  }

  async function restore() {
    setError(null); setNotice(null);
    const result = await studioRestore();
    if (!result.ok) return setError(result.error);
    setNotice(result.data.restored ? `The old pictures of ${result.data.restored} product${result.data.restored === 1 ? "" : "s"} are back.` : "Nothing to restore.");
  }

  const fromFinder = (p: FoundPicture) => add([{ source: p.source, path: p.path, preview: p.url || "", name: p.title || (p.source === "generated" ? "AI picture" : "Found picture") }]);
  const tooMany = left !== null && pictures.length > left;
  return (
    <>
      <section className="dashboard-card studio-run" aria-labelledby="studio-run">
        <h2 id="studio-run">Run Studio</h2>
        <p className="muted">Choose up to {max} pictures, then the look. Studio works on one picture at a time; you can leave this page while it works.</p>
        <div className="studio-actions">
          <input ref={files} type="file" multiple accept="image/jpeg,image/png,image/webp" className="visually-hidden" aria-label="Upload photos" onChange={(e) => upload(e.target.files)} disabled={Boolean(busy) || room <= 0} />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => files.current?.click()} disabled={Boolean(busy) || room <= 0}>Upload photos</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPicking(true)} disabled={Boolean(busy) || room <= 0}>Use my product pictures</button>
          {pictures.length ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPictures([]); setConfirming(false); }} disabled={Boolean(busy)}>Clear all</button> : null}
        </div>
        {picking ? <ProductPicker mode="pictures" onClose={() => setPicking(false)} onPictures={(list) => { add(list.map((p) => ({ source: "product", ...p }))); setPicking(false); }} /> : null}
        {busy ? <p role="status" className="studio-waiting">{busy}</p> : null}
        {error ? <p className="form-error" role="alert">{message(error)}</p> : null}
        {notice ? <p className="studio-saved" role="status">{notice}</p> : null}

        {pictures.length ? (
          <>
            <p className="studio-count"><strong>{pictures.length}</strong> of {max} pictures chosen</p>
            <ul className="studio-chosen">
              {pictures.map((p, i) => (
                <li key={p.source === "product" ? `${p.product_id}:${p.index}` : p.path}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.preview ? <img src={p.preview} alt="" /> : <span className="thumb-empty" />}
                  <span className="studio-chosen-name" title={p.name}>{p.source === "product" ? `${p.name} (${p.index + 1})` : p.name}</span>
                  <button type="button" className="studio-remove" onClick={() => setPictures((list) => list.filter((_, j) => j !== i))} aria-label={`Remove ${p.name}`}>×</button>
                </li>
              ))}
            </ul>

            <fieldset className="studio-modes">
              <legend>Look</legend>
              <label><input type="radio" name="studio-mode" checked={mode === "template"} onChange={() => setMode("template")} /> My template{template ? <small className="muted"> · {opsSummary(template)}</small> : <small className="muted"> · none saved yet (Munshi&apos;s simple look is used)</small>}</label>
              <label><input type="radio" name="studio-mode" checked={mode === "simple"} onChange={() => setMode("simple")} /> Keep simple<small className="muted"> · straightened, white background, square</small></label>
              <label><input type="radio" name="studio-mode" checked={mode === "custom"} onChange={() => setMode("custom")} /> Custom for this batch</label>
            </fieldset>
            {mode === "custom" ? <TemplateEditor mode="custom" initial={custom} assets={assets} samples={samples} storeName={storeName} onChange={setCustom} /> : null}

            {confirming ? (
              <div className="studio-confirm" role="alertdialog" aria-label="Confirm">
                <p>Make {pictures.length} Studio picture{pictures.length === 1 ? "" : "s"}? {left !== null ? `You have ${left} Studio picture${left === 1 ? "" : "s"} left today.` : ""}
                  {mode === "custom" && ["cutout_color", "cutout_image", "generated"].includes(custom.background.mode) ? " Each also uses a background removal." : ""}
                  {mode === "custom" && custom.background.mode === "generated" ? " Each AI scene uses an AI picture." : ""}</p>
                {tooMany ? <p className="form-error">That&apos;s more than today&apos;s limit: remove {pictures.length - (left || 0)}, or try again tomorrow.</p> : null}
                <button type="button" className="btn btn-primary btn-sm" onClick={start} disabled={Boolean(busy) || tooMany}>Yes, start</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)} disabled={Boolean(busy)}>Make {pictures.length} picture{pictures.length === 1 ? "" : "s"}</button>
            )}
          </>
        ) : <p className="muted studio-empty">No pictures chosen yet.</p>}
        <p className="muted studio-small">
          Used a Studio picture on a product by mistake? <button type="button" className="link-button" onClick={restore}>Restore old pictures</button> (the last change of each product).
        </p>
      </section>
      <PictureFinder usage={usage} studioOn exempt={exempt} onAddToBatch={fromFinder} />
    </>
  );
}
