import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import ActionForm from "../../components/admin/ActionForm";
import { saveProtectedSettings } from "../actions";

type Settings = {
  protected_payments_enabled: boolean; munshi_account_title: string | null; munshi_bank_name: string | null; munshi_account_number: string | null;
  protected_terms_text: string | null; protected_terms_version: string | null; return_window_hours: number; protected_fee_rate: number; protected_fee_minimum: number;
  payout_day?: number;
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The Munshi Protected switch and settings, and links to its queues.
export default async function ProtectedSettings() {
  const { data, error } = await adminPage<{ settings: Settings | null }>("protected/settings");
  if (!data?.settings) return <p className="form-error">{errorText(error)}</p>;
  const s = data.settings;
  return (
    <>
      <h1>Munshi Protected</h1>
      <p>
        <strong>{s.protected_payments_enabled ? "On" : "Off"}.</strong>{" "}
        <Link href="/admin/protected/payments">Payments to confirm</Link> · <Link href="/admin/protected/returns">Returns and refunds</Link> · <Link href="/admin/protected/payouts">Payouts due</Link> · <Link href="/admin/protected/ledger">Ledger and reconciliation</Link> · <Link href="/admin/trust">Verification requests</Link>
      </p>
      <p className="muted">While it is off no store can opt in and nothing Protected shows anywhere; orders already held still complete. Fees: plans, else {Number(s.protected_fee_rate) * 100}% and at least Rs {s.protected_fee_minimum} (Plans page).</p>
      <section className="dashboard-card">
        <ActionForm action={saveProtectedSettings} submit="Save" confirm="Save the Munshi Protected settings? Turning it on lets stores opt in.">
          <label>Munshi&rsquo;s account title<input className="input" name="munshi_account_title" maxLength={80} defaultValue={s.munshi_account_title || ""} /></label>
          <label>Bank<input className="input" name="munshi_bank_name" maxLength={80} defaultValue={s.munshi_bank_name || ""} /></label>
          <label>IBAN or account number<input className="input" name="munshi_account_number" maxLength={40} defaultValue={s.munshi_account_number || ""} /></label>
          <label>Payout day (weekly, Pakistan time)
            <select className="input" name="payout_day" defaultValue={String(s.payout_day ?? 1)}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </label>
          <label>Return window (hours)<input className="input" name="return_window_hours" type="number" min={24} max={336} defaultValue={s.return_window_hours} /></label>
          <label>Terms version (change it when the terms change; stores accept again)<input className="input" name="protected_terms_version" maxLength={20} defaultValue={s.protected_terms_version || ""} /></label>
          <label>Terms shown to stores at opt-in<textarea className="input" name="protected_terms_text" rows={10} maxLength={8000} defaultValue={s.protected_terms_text || ""} /></label>
          <label className="check-row"><input type="checkbox" name="protected_payments_enabled" defaultChecked={s.protected_payments_enabled} /> Munshi Protected is on</label>
        </ActionForm>
      </section>
    </>
  );
}
