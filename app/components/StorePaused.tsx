// A suspended or banned store. Its products stay visible (nothing is hidden
// automatically), but orders and questions are paused: until the end time (sellers.paused_until, public),
// or with no end ("infinity") for a banned store. Why it was suspended is never shown publicly.
import { formatDate } from "../../lib/orders/text";

/** "infinity" (no end), the end time when it is still ahead, else null. */
export function pausedUntil(until: string | null | undefined): string | null {
  if (until === "infinity") return until;
  const at = Date.parse(until || "");
  return Number.isFinite(at) && at > Date.now() ? (until as string) : null;
}

export default function StorePaused({ until }: { until: string | null | undefined }) {
  const end = pausedUntil(until);
  if (!end) return null;
  return (
    <p className="store-paused" role="status">
      {end === "infinity" ? (
        <><strong>Not taking orders.</strong> This store isn&rsquo;t available on Munshi Mart right now. Orders and questions are paused.</>
      ) : (
        <><strong>Temporarily unavailable.</strong> This store is suspended until {formatDate(end)}. Orders and questions are paused until then.</>
      )}
    </p>
  );
}
