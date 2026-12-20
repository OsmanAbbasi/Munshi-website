// Munshi's Instagram and Facebook pages: icon links in the footer and
// the contact section. Each link names its page for screen readers and opens in a new tab.
import { SOCIALS } from "../../lib/contact";

function InstagramIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
    </svg>
  );
}

const ICONS = { Instagram: InstagramIcon, Facebook: FacebookIcon } as const;

/** Icon links; `labelled` also shows each page's name (the contact section), otherwise icons only (the footer). */
export default function SocialLinks({ labelled = false, size = 20, className }: { labelled?: boolean; size?: number; className?: string }) {
  return (
    <span className={`social-links${className ? ` ${className}` : ""}`}>
      {SOCIALS.map((s) => {
        const Glyph = ICONS[s.name];
        return (
          <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={labelled ? undefined : `Munshi on ${s.name} (opens in a new tab)`} title={labelled ? undefined : `${s.name} ${s.handle}`}>
            <Glyph size={size} />
            {labelled ? <span>{s.name} <span className="muted">{s.handle}</span></span> : null}
          </a>
        );
      })}
    </span>
  );
}
