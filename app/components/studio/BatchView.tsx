"use client";
// One Studio batch. While pictures are waiting or being made the page asks every 3 seconds; waiting
// pictures can be cancelled (their counts are given back). Finished pictures show before / after, Studio's warnings in
// plain words, a download (one, or all as a zip made in the browser) and "Use on product".
import { useEffect, useState } from "react";
import { studioBatch, studioCancel, studioUse } from "../../seller/dashboard/studio-actions";
import ProductPicker from "./ProductPicker";
import { zipStored } from "../../../lib/studio/zip";
import { errorText } from "../../../lib/accounts/text";
import { STEP_NAMES, STUDIO_ERRORS, warningText, type BatchJob, type BatchView as View } from "../../../lib/studio/model";

const message = (code: string) => STUDIO_ERRORS[code] || errorText(code);
const OPEN = new Set(["queued", "running"]);
const extension = (format: string | null) => (format === "jpeg" ? "jpg" : format === "png" ? "png" : "webp");
const fileName = (job: BatchJob) => `munshi-studio-${String(job.position).padStart(2, "0")}.${extension(job.format)}`;
const STATUS: Record<BatchJob["status"], string> = { queued: "Waiting", running: "Working", done: "Done", failed: "Couldn't be made", cancelled: "Cancelled" };

function JobCard({ job, onUse }: { job: BatchJob; onUse: (job: BatchJob) => void }) {
  const [before, setBefore] = useState(false);
  const shown = before || !job.after_url ? job.before_url : job.after_url;
  return (
    <li className={`studio-job ${job.status}`}>
      <div className="studio-job-picture">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={shown} alt={`Picture ${job.position}, ${before || !job.after_url ? "before" : "after"} Studio`} loading="lazy" /> : <span className="studio-job-empty" />}
        {job.status === "running" ? <span className="studio-job-step">{STEP_NAMES[job.step || "start"] || "Working"}…</span> : null}
      </div>
      <p className="studio-job-head">
        <strong>{job.position}</strong> <span className={`studio-status ${job.status}`}>{STATUS[job.status]}</span>
      </p>
      {job.removed ? <p className="muted studio-small">Removed by Munshi. See the notice on your dashboard home.</p> : null}
      {job.status === "failed" ? <p className="muted studio-small">{job.error === "limit" ? message("limit") : "This picture couldn't be made. Try another photo."}</p> : null}
      {job.warnings.length ? <ul className="studio-warnings">{job.warnings.map((w) => <li key={w}>{warningText(w)}</li>)}</ul> : null}
      {job.status === "done" && job.after_url && !job.removed ? (
        <div className="studio-actions">
          {job.before_url ? (
            <button type="button" className="btn btn-ghost btn-sm" aria-pressed={before} onClick={() => setBefore((b) => !b)}>{before ? "Show after" : "Show before"}</button>
          ) : null}
          <a className="btn btn-outline btn-sm" href={`${job.after_url}${job.after_url.includes("?") ? "&" : "?"}download=${fileName(job)}`} download={fileName(job)}>Download</a>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onUse(job)}>Use on product</button>
        </div>
      ) : null}
    </li>
  );
}

export default function BatchView({ batchId, initial, poll = true }: { batchId: string; initial: View; /** false: development preview only. */ poll?: boolean }) {
  const [view, setView] = useState<View>(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [placing, setPlacing] = useState<BatchJob | null>(null);
  const [zipping, setZipping] = useState<string | null>(null);
  const open = view.jobs.some((j) => OPEN.has(j.status));

  useEffect(() => {
    if (!open || !poll) return;
    let stopped = false;
    const timer = setTimeout(async () => {
      const next = await studioBatch(batchId);
      if (stopped) return;
      if (next.ok) setView(next.data); else setError(next.error);
    }, 3000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [batchId, open, poll, view]);

  const counts = { done: view.jobs.filter((j) => j.status === "done").length, failed: view.jobs.filter((j) => j.status === "failed").length,
    cancelled: view.jobs.filter((j) => j.status === "cancelled").length, waiting: view.jobs.filter((j) => j.status === "queued").length };
  const finished = counts.done + counts.failed + counts.cancelled;
  const percent = view.jobs.length ? Math.round((finished / view.jobs.length) * 100) : 0;
  const ready = view.jobs.filter((j) => j.status === "done" && j.after_url);

  async function cancel() {
    setError(null);
    const result = await studioCancel(batchId);
    if (!result.ok) return setError(result.error);
    setNotice(`${result.data.cancelled} waiting picture${result.data.cancelled === 1 ? "" : "s"} cancelled (not counted).`);
    const next = await studioBatch(batchId); if (next.ok) setView(next.data);
  }

  async function downloadAll() {
    setError(null);
    try {
      const files = [];
      for (let i = 0; i < ready.length; i += 1) {
        setZipping(`Getting picture ${i + 1} of ${ready.length}…`);
        const response = await fetch(ready[i].after_url!);
        if (!response.ok) throw new Error("expired");
        files.push({ name: fileName(ready[i]), data: new Uint8Array(await response.arrayBuffer()) });
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([zipStored(files) as BlobPart], { type: "application/zip" }));
      link.download = `munshi-studio-${batchId.slice(0, 8)}.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
    } catch {
      setError("links_expired");
    } finally {
      setZipping(null);
    }
  }

  async function placeOn(job: BatchJob, productId: string, place: "first" | number, name: string) {
    setPlacing(null); setNotice(null); setError(null);
    const result = await studioUse({ job_id: job.id, product_id: productId, place });
    if (!result.ok) return setError(result.error);
    setNotice(`Added to "${name}". "Restore old pictures" on the Studio page undoes it.`);
  }

  function onUse(job: BatchJob) {
    // A picture from a product goes back in its place, unless the store chooses another.
    if (job.product_id && job.product_picture !== null) {
      if (window.confirm(`Replace picture ${job.product_picture + 1} of its product with this one?`)) return void placeOn(job, job.product_id, job.product_picture, "the product");
    }
    setPlacing(job);
  }

  return (
    <>
      <section className="dashboard-card studio-batch" aria-labelledby="studio-batch">
        <h2 id="studio-batch">{open ? "Studio is working" : view.batch.status === "cancelled" ? "Batch cancelled" : "Batch finished"}</h2>
        <div className="studio-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Batch progress">
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="studio-progress-text" aria-live="polite">
          {finished} of {view.jobs.length} finished · {counts.done} done{counts.failed ? ` · ${counts.failed} couldn't be made` : ""}{counts.cancelled ? ` · ${counts.cancelled} cancelled` : ""}{counts.waiting ? ` · ${counts.waiting} waiting` : ""}
        </p>
        <div className="studio-actions">
          {counts.waiting ? <button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Cancel waiting pictures</button> : null}
          {ready.length > 1 ? <button type="button" className="btn btn-primary btn-sm" onClick={downloadAll} disabled={Boolean(zipping)}>Download all ({ready.length}, zip)</button> : null}
        </div>
        {zipping ? <p role="status" className="studio-waiting">{zipping}</p> : null}
        {error ? <p className="form-error" role="alert">{error === "links_expired" ? "The download links have expired. Reload the page and try again." : message(error)}</p> : null}
        {notice ? <p className="studio-saved" role="status">{notice}</p> : null}
        <p className="muted studio-small">Pictures are kept for 7 days. Links on this page work for an hour; reload for fresh ones.</p>
      </section>
      {placing ? (
        <section className="dashboard-card">
          <h2>Use picture {placing.position} on a product</h2>
          <ProductPicker mode="place" onPlace={(id, place, name) => placeOn(placing, id, place, name)} onClose={() => setPlacing(null)} />
        </section>
      ) : null}
      <ul className="studio-gallery">
        {view.jobs.map((job) => <JobCard key={job.id} job={job} onUse={onUse} />)}
      </ul>
    </>
  );
}
