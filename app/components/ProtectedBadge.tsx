// "Protected by Munshi", a gold shield, and the protection panel. Shown only for a
// store that opted in while the global switch is on (the catalogue drops the flag otherwise).
import { PROTECTION_PANEL } from "../../lib/protected";

export function ProtectedShield({ size = 18 }: { size?: number }) {
  return (
    <svg className="protected-shield" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2.2l7.6 2.9v6.1c0 4.8-3.2 8.9-7.6 10.6-4.4-1.7-7.6-5.8-7.6-10.6V5.1z" fill="#e9b949" stroke="#b8860b" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8.5 12.1l2.4 2.4 4.6-4.6" fill="none" stroke="#10261f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ProtectedBadge({ on, compact = false }: { on?: boolean; compact?: boolean }) {
  if (!on) return null;
  if (compact) {
    return (
      <span className="protected-compact" title="Protected by Munshi" aria-label="Protected by Munshi">
        <ProtectedShield size={14} />
      </span>
    );
  }
  return (
    <span className="protected-badge">
      <ProtectedShield />
      <span>Protected by Munshi</span>
    </span>
  );
}

/** The explicit protection panel: store page, product pages and checkout. */
export function ProtectionPanel({ on }: { on?: boolean }) {
  if (!on) return null;
  return (
    <div className="protection-panel" role="note">
      <p className="protection-title"><ProtectedShield /> <strong>Offers Munshi Protected payment</strong></p>
      <p>{PROTECTION_PANEL}</p>
    </div>
  );
}
