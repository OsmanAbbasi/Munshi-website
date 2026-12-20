"use client";
// Close a notice from Munshi on the dashboard home.
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { dismissNotice } from "../../seller/dashboard/actions";

export default function NoticeDismiss({ id }: { id: string }) {
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => start(async () => { await dismissNotice(id); router.refresh(); })}>
      Close
    </button>
  );
}
