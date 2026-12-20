import Link from "next/link";
import AccountActions from "../../../components/admin/AccountActions";

// One buyer's account actions (warning, suspension, ban, lift) and history.
export default async function AdminBuyer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <p><Link href="/admin/buyers">← Buyers</Link></p>
      <h1>Buyer</h1>
      <AccountActions role="buyer" userId={id} />
    </>
  );
}
