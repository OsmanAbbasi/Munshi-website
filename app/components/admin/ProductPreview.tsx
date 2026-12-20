"use client";
// Admin: the newest products Munshi read from a store, to check them after "Sync now" and before
// switching the store on for WhatsApp search or Konnect.
import { useActionState } from "react";
import { previewIntegration, type PreviewState } from "../../admin/actions";
import { errorText } from "../../../lib/accounts/text";

export default function ProductPreview({ integrationId }: { integrationId: string }) {
  const [state, run, loading] = useActionState<PreviewState, FormData>(previewIntegration.bind(null, integrationId), {});
  const preview = state.preview;
  return (
    <form action={run} className="admin-form">
      <button className="btn btn-sm btn-ghost" disabled={loading}>{loading ? "Loading…" : "Preview products"}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {preview ? (
        preview.strategy === "live" ? (
          <p className="muted">This store is searched live (nothing is copied). Use Test connection to see what a search finds.</p>
        ) : !preview.products.length ? (
          <p className="muted">No products read yet. Press Sync now, then preview again.</p>
        ) : (
          <div className="probe-report">
            <p className="muted">{preview.count ?? preview.products.length} products read. Newest:</p>
            <table className="admin-table">
              <tbody>
                {preview.products.map((p) => (
                  <tr key={p.url}><td><a href={p.url} target="_blank" rel="noreferrer">{p.name}</a></td><td>{p.price_text || "—"}</td><td>{p.in_stock === false ? "Out of stock" : ""}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </form>
  );
}
