// One Studio batch (progress, cancel, results). The catalogue service answers "not found" for a batch
// of another store, and signs links only to this store's own files.
import Link from "next/link";
import { notFound } from "next/navigation";
import { errorText } from "../../../../../../lib/accounts/text";
import { dashboardPage } from "../../../../../../lib/seller/api";
import type { BatchView as View } from "../../../../../../lib/studio/model";
import BatchView from "../../../../../components/studio/BatchView";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudioBatchPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  if (!UUID.test(batchId)) notFound();
  const { data, error } = await dashboardPage<View>("seller/studio/batches/get", { batch_id: batchId });
  if (!data) {
    if (error === "not_found") notFound();
    return <p className="form-error">{errorText(error)}</p>;
  }
  return (
    <>
      <p><Link href="/seller/dashboard/studio">← Studio</Link></p>
      <h1>Studio batch</h1>
      <BatchView batchId={batchId} initial={data} />
    </>
  );
}
