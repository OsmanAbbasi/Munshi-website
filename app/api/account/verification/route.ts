// GET /api/account/verification: has Munshi received this browser's code yet?
// Reads only the httpOnly verification cookie; returns only a status word.
import { headers } from "next/headers";
import { clientIp } from "../../../../lib/accounts/model";
import { callAccounts } from "../../../../lib/accounts/service";
import { pendingVerification } from "../../../../lib/accounts/session";

export async function GET() {
  const noStore = { "Cache-Control": "no-store" };
  const pending = await pendingVerification();
  if (!pending) return Response.json({ status: "none" }, { headers: noStore });
  const h = await headers();
  const result = await callAccounts<{ status: string }>("verification/status", {
    verification_id: pending.id,
    ticket: pending.ticket,
    ip: clientIp(h.get("x-forwarded-for"), h.get("x-real-ip")),
  });
  const status = result.ok && ["pending", "verified", "expired", "failed", "used"].includes(result.data.status) ? result.data.status : "unknown";
  return Response.json({ status }, { headers: noStore });
}
