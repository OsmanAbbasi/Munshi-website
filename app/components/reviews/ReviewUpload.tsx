"use client";
// Review photos (buyers) and dispute evidence (both sides): straight to a private staging area with a
// one-time link, then this site's server re-encodes the image. Up to 3.
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { finishReviewUpload, startReviewUpload } from "../../review-actions";
import { errorText } from "../../../lib/accounts/text";
import { fileProblem, PHOTO_LIMITS } from "../../../lib/seller/photo-rules";

const client = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
};

export type Uploaded = { id: string; url: string | null; name: string };

export default function ReviewUpload({ role, kind, files, onChange, label, max: limit }: {
  role: "buyer" | "seller"; kind: "photo" | "evidence"; files: Uploaded[]; onChange: (files: Uploaded[]) => void; label: string;
  // Return photos allow 5.
  max?: number;
}) {
  // Up to 4 review photos or 3 evidence screenshots; JPEG, PNG or WebP of up to 5 MB each.
  const max = limit ?? (kind === "photo" ? PHOTO_LIMITS.maxReviewPhotos : PHOTO_LIMITS.maxEvidence);
  const [state, setState] = useState<{ working?: boolean; error?: string }>({});
  async function upload(file: File) {
    const problem = fileProblem(file, PHOTO_LIMITS.smallBytes);
    if (problem) return setState({ error: problem });
    setState({ working: true });
    const ticket = await startReviewUpload(role, kind, file.type, file.size);
    if (!ticket.ok) return setState({ error: ticket.error });
    const storage = client();
    if (!storage) return setState({ error: "not_configured" });
    const { error } = await storage.storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
    if (error) return setState({ error: "storage_unavailable" });
    const done = await finishReviewUpload(role, ticket.upload_id);
    if (!done.ok) return setState({ error: done.error });
    onChange([...files, { id: done.upload_id, url: done.url, name: file.name }]);
    setState({});
  }
  return (
    <div className="review-upload">
      {files.length ? (
        <ul className="review-upload-list">
          {files.map((f) => (
            <li key={f.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.url ? <img src={f.url} alt="" width={56} height={56} /> : <span className="muted">{f.name}</span>}
              <button type="button" className="text-link" onClick={() => onChange(files.filter((x) => x.id !== f.id))}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length < max ? (
        <label className="btn btn-outline btn-sm">
          {state.working ? "Uploading…" : label}
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={state.working}
            onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ""; }} />
        </label>
      ) : null}
      <p className="muted upload-hint">{files.length}/{max} · JPEG, PNG or WebP, up to 5 MB each</p>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </div>
  );
}
