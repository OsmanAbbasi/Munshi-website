"use client";
// The buyer's payment screenshot goes straight to a private staging path with a
// one-time link, then this site's server decodes and re-encodes it into the private payment-proofs
// bucket. Nobody can read it without a short-lived signed link.
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { finishProofUpload, startProofUpload } from "../orders/actions";
import { errorText } from "../../lib/accounts/text";
import { ORDER_TEXT as T } from "../../lib/orders/text";
import { fileProblem, PHOTO_LIMITS } from "../../lib/seller/photo-rules";

const client = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
};

export default function ProofUpload({ orderId }: { orderId: string }) {
  const [state, setState] = useState<{ working?: boolean; error?: string; done?: boolean }>({});
  async function upload(file: File) {
    // One JPEG, PNG or WebP image of up to 5 MB; the server checks again after decoding it.
    const problem = fileProblem(file, PHOTO_LIMITS.smallBytes);
    if (problem) return setState({ error: problem });
    setState({ working: true });
    const ticket = await startProofUpload(orderId, file.type, file.size);
    if (!ticket.ok) return setState({ error: ticket.error });
    const storage = client();
    if (!storage) return setState({ error: "not_configured" });
    const { error } = await storage.storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
    if (error) return setState({ error: "storage_unavailable" });
    const done = await finishProofUpload(orderId, ticket.proof_id);
    setState(done.error ? { error: done.error } : { done: true });
  }
  return (
    <div className="proof-upload">
      <label className="btn btn-primary btn-sm">
        {state.working ? T.orders.uploading : T.orders.uploadProof}
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={state.working}
          onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ""; }} />
      </label>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.done ? <p className="muted" role="status">{T.orders.proofSent}</p> : null}
    </div>
  );
}
