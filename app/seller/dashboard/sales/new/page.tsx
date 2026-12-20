import Link from "next/link";
import { dashboardPage, dashboardCall } from "../../../../../lib/seller/api";
import { errorText } from "../../../../../lib/accounts/text";
import type { SaleDetail, SaleList } from "../../../../../lib/seller/sales";
import SaleWizard from "../../../../components/seller/SaleWizard";

// Create a sale, edit a scheduled one (?id=) or copy an ended one (?from=; the rules apply again).
export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ id?: string; from?: string }> }) {
  const { id, from } = await searchParams;
  const { data, error } = await dashboardPage<SaleList>("seller/sales/list");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const sourceId = id || from;
  const detail = sourceId ? await dashboardCall<SaleDetail>("seller/sales/get", { campaign_id: sourceId }) : null;
  if (detail && !detail.ok) return <p className="form-error">{errorText(detail.error)}</p>;
  const source = detail?.ok ? detail.data : null;
  return (
    <>
      <p><Link href="/seller/dashboard/sales">← Sales</Link></p>
      <h1>{id ? "Edit sale" : from ? "Copy sale" : "Create sale"}</h1>
      <SaleWizard categories={data.categories} limits={data.limits} source={source} mode={id ? "edit" : from ? "copy" : "new"} />
    </>
  );
}
