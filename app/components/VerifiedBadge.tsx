// The Verified badge, a gold star with a tick inside and the word "Verified".
// Tapping or clicking it shows what it means (no script needed: <details>). `compact` is the small
// star used on product cards and search results. The last sentence names Munshi Protected, so it
// appears only while protected payments are switched on.
export const VERIFIED_TEXT =
  "This seller's identity has been checked by Munshi, and they have a strong record of delivered orders and positive ratings. Verified sellers are reliable, but Munshi doesn't guarantee every order.";
export const VERIFIED_PROTECTED_SENTENCE = "For full protection, choose Munshi Protected payment.";
export const verifiedText = (protectedPayments = false) => (protectedPayments ? `${VERIFIED_TEXT} ${VERIFIED_PROTECTED_SENTENCE}` : VERIFIED_TEXT);

export function VerifiedStar({ size = 18 }: { size?: number }) {
  return (
    <svg className="verified-star" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 1.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 16.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
        fill="#e9b949"
        stroke="#b8860b"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M8.4 11.6l2.4 2.4 4.8-4.8" fill="none" stroke="#10261f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function VerifiedBadge({ verified, compact = false, protectedPayments = false }: { verified?: boolean; compact?: boolean; protectedPayments?: boolean }) {
  if (!verified) return null;
  if (compact) {
    return (
      <span className="verified-compact" title="Verified seller" aria-label="Verified seller">
        <VerifiedStar size={14} />
      </span>
    );
  }
  return (
    <details className="verified-badge">
      <summary aria-label="Verified seller: what this means">
        <VerifiedStar />
        <span>Verified</span>
      </summary>
      <p role="note">{verifiedText(protectedPayments)}</p>
    </details>
  );
}
