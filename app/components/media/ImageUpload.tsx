"use client";
// One picture upload box (banners, category pictures, store logo and cover). The browser crops
// and resizes the picture and converts it to WebP, uploads it with a one-time link (with progress), and the
// server checks and re-encodes it before the catalogue service confirms it. The chosen address is kept in a
// hidden form field (`name`) and/or passed to `onChange`.
import { useId, useRef, useState } from "react";
import { finishMediaUpload, startMediaUpload } from "../../media-actions";
import { MEDIA_ERRORS, MEDIA_SPECS, sizeHint, type MediaPurpose } from "../../../lib/media/specs";
import { prepareImage, uploadWithProgress } from "../../../lib/media/resize";
import { errorText } from "../../../lib/accounts/text";

type Props = {
  purpose: MediaPurpose;
  label: string;
  /** Hidden form field for the picture's address. */
  name?: string;
  initial?: string | null;
  onChange?: (url: string | null) => void;
  /** Banners: shows the middle 80% where text should stay. */
  safeZone?: boolean;
  /** Extra guidance under the size hint. */
  note?: string;
  removable?: boolean;
  disabled?: boolean;
};

type Phase = { step: "idle" } | { step: "preparing" } | { step: "uploading"; percent: number } | { step: "checking" };

const message = (code: string) => MEDIA_ERRORS[code] || errorText(code);

export default function ImageUpload({ purpose, label, name, initial = null, onChange, safeZone = false, note, removable = true, disabled = false }: Props) {
  const spec = MEDIA_SPECS[purpose];
  const [url, setUrl] = useState<string | null>(initial);
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const busy = phase.step !== "idle";

  const choose = (next: string | null) => {
    setUrl(next);
    onChange?.(next);
  };

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) return setError("not_configured");
    try {
      setPhase({ step: "preparing" });
      const prepared = await prepareImage(file, spec);
      if (!prepared.ok) throw new Error(prepared.error);
      const ticket = await startMediaUpload(purpose, prepared.type, prepared.blob.size);
      if (!ticket.ok) throw new Error(ticket.error);
      setPhase({ step: "uploading", percent: 0 });
      const target = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/upload/sign/seller-uploads/${ticket.path}?token=${encodeURIComponent(ticket.token)}`;
      const sent = await uploadWithProgress(target, anonKey, prepared.blob, (percent) => setPhase({ step: "uploading", percent }));
      if (!sent) throw new Error("upload_failed");
      setPhase({ step: "checking" });
      const done = await finishMediaUpload(ticket.upload_id);
      if (!done.ok) throw new Error(done.error);
      choose(done.url);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "unavailable");
    } finally {
      setPhase({ step: "idle" });
      if (input.current) input.current.value = "";
    }
  }

  const status =
    phase.step === "preparing" ? "Preparing picture…"
    : phase.step === "uploading" ? `Uploading… ${phase.percent}%`
    : phase.step === "checking" ? "Checking picture…"
    : null;

  return (
    <div className="image-upload">
      {name ? <input type="hidden" name={name} value={url || ""} /> : null}
      <div className="image-upload-head">
        <label htmlFor={id} className="image-upload-label">{label}</label>
        <p className="image-upload-hint">{sizeHint(spec)}{note ? ` ${note}` : ""}</p>
      </div>
      <div className="image-upload-frame" style={{ aspectRatio: `${spec.width} / ${spec.height}` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`${label}: current picture`} />
        ) : (
          <span className="image-upload-empty">No picture yet</span>
        )}
        {safeZone ? <span className="image-upload-safe" aria-hidden="true" /> : null}
        {busy ? (
          <span className="image-upload-busy" role="status">
            <span>{status}</span>
            {phase.step === "uploading" ? (
              <progress max={100} value={phase.percent} aria-label="Upload progress">{phase.percent}%</progress>
            ) : null}
          </span>
        ) : null}
      </div>
      {safeZone ? <p className="image-upload-hint">Keep any text inside the dashed box (the middle 80%); the edges may be cropped on phones.</p> : null}
      <div className="image-upload-actions">
        <input
          ref={input}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="visually-hidden"
          disabled={busy || disabled}
          onChange={(event) => upload(event.target.files?.[0])}
        />
        <button type="button" className="btn btn-outline btn-sm" disabled={busy || disabled} onClick={() => input.current?.click()}>
          {url ? "Replace picture" : "Upload picture"}
        </button>
        {url && removable ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy || disabled} onClick={() => choose(null)}>Remove</button>
        ) : null}
      </div>
      {error ? <p className="form-error" role="alert">{message(error)}</p> : null}
    </div>
  );
}
