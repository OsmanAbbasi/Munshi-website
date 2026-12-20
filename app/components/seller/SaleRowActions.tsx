"use client";
// One sale's actions: edit (scheduled), end early (asks first), copy (ended; the rules apply again), and
// "N products can now join" with "Add them" (only on the store's click).
import Link from "next/link";
import { useState, useTransition } from "react";
import { addJoinable, endSale } from "../../seller/dashboard/sales-actions";
import { errorText } from "../../../lib/accounts/text";

export default function SaleRowActions({ id, status, name, joinable }: { id: string; status: string; name: string; joinable: number }) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const live = status === "active" || status === "scheduled";
  return (
    <div className="sale-actions">
      {status === "scheduled" ? <Link className="btn btn-outline btn-sm" href={`/seller/dashboard/sales/new?id=${id}`}>Edit</Link> : null}
      {live ? (
        <button type="button" className="btn btn-ghost btn-sm danger" disabled={busy}
          onClick={() => { if (window.confirm(status === "scheduled" ? `Cancel "${name}"? It will not start.` : `End "${name}" now? Prices go back to normal at once.`)) start(async () => { const r = await endSale(id); setMessage(r.ok ? "Ended." : errorText(r.error)); }); }}>
          {status === "scheduled" ? "Cancel sale" : "End early"}
        </button>
      ) : <Link className="btn btn-outline btn-sm" href={`/seller/dashboard/sales/new?from=${id}`}>Copy as a new sale</Link>}
      {live && joinable > 0 ? (
        <span className="sale-joinable">
          {joinable} {joinable === 1 ? "product can" : "products can"} now join
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => start(async () => { const r = await addJoinable(id); setMessage(r.ok ? `Added ${r.data.count}.` : errorText(r.error)); })}>Add them</button>
        </span>
      ) : null}
      {message ? <span className="muted" role="status">{message}</span> : null}
    </div>
  );
}
