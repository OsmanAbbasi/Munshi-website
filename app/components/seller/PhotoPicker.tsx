"use client";
// Photos for a product or the store picture. Each file goes straight from the browser to
// a private staging area with a one-time link (so large photos never pass through this
// website's server), then the server decodes, checks and re-encodes it before it is used.
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { finishPhotoUpload, startPhotoUpload } from "../../seller/dashboard/actions";
import { fileProblem } from "../../../lib/seller/photo-rules";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";

type Props = { name: string; kind: "product" | "avatar"; initial: string[]; max: number };

function storageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

export default function PhotoPicker({ name, kind, initial, max }: Props) {
  const [urls, setUrls] = useState<string[]>(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const room = max - urls.length;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    if (!chosen.length) return setError("too_many_photos");
    const client = storageClient();
    if (!client) return setError("not_configured");
    setBusy((n) => n + chosen.length);
    for (const file of chosen) {
      try {
        const problem = fileProblem(file);
        if (problem) throw new Error(problem);
        const ticket = await startPhotoUpload(kind, file.type, file.size);
        if (!ticket.ok) throw new Error(ticket.error);
        const { error: uploadError } = await client.storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
        if (uploadError) throw new Error("storage_unavailable");
        const done = await finishPhotoUpload(ticket.upload_id);
        if (!done.ok) throw new Error(done.error);
        setUrls((current) => (kind === "avatar" ? [done.url] : [...current, done.url].slice(0, max)));
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : "unavailable");
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  const move = (index: number, by: number) =>
    setUrls((current) => {
      const next = [...current];
      const target = index + by;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <div className="photo-picker">
      <input type="hidden" name={name} value={kind === "avatar" ? urls[0] || "" : JSON.stringify(urls)} />
      <div className="photo-grid">
        {urls.map((url, index) => (
          <figure key={url}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`${T.photo} ${index + 1}`} />
            <figcaption>
              {kind === "product" ? (
                <>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(index, -1)} disabled={index === 0} aria-label={T.moveEarlier}>←</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(index, 1)} disabled={index === urls.length - 1} aria-label={T.moveLater}>→</button>
                </>
              ) : null}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUrls((current) => current.filter((u) => u !== url))}>{T.remove}</button>
            </figcaption>
          </figure>
        ))}
      </div>
      {urls.length < max ? (
        <label className="btn btn-outline btn-sm photo-add">
          {busy ? T.uploading : kind === "avatar" ? T.choosePicture : T.addPhotos}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple={kind === "product"} hidden disabled={busy > 0} onChange={(event) => { void add(event.target.files); event.target.value = ""; }} />
        </label>
      ) : null}
      <small className="muted">{kind === "avatar" ? T.avatarHint : T.photoHint(max)}</small>
      {error ? <p className="form-error" role="alert">{errorText(error)}</p> : null}
    </div>
  );
}
