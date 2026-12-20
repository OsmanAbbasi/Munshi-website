// The shared contact section, used by /connect, /about, /contact, /help and the
// footer: the Support and Management numbers, Munshi's public emails with what each is for, the
// Instagram and Facebook pages, plus the Founder row on /about. Never the seller support address (stores only).
import { contactOrder, emailOrder, FOUNDER } from "../../lib/contact";
import SocialLinks from "./SocialLinks";

function LinkedInIcon() {
  return (
    <svg className="linkedin-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

export default function ContactSection({
  managementFirst = false,
  withFounder = false,
  heading = "Contact Munshi",
  compact = false,
  className,
  reveal = false,
}: {
  managementFirst?: boolean;
  withFounder?: boolean;
  heading?: string;
  compact?: boolean;
  className?: string;
  /** Fade in on scroll (see RevealOnScroll). */
  reveal?: boolean;
}) {
  const base = compact ? "contact-section compact" : `contact-section ${className || "dashboard-card"}`;
  return (
    <section className={base} id="contact" aria-label={heading} {...(reveal ? { "data-reveal": "" } : {})}>
      {compact ? null : <h2>{heading}</h2>}
      <ul>
        {contactOrder(managementFirst).map((c) => (
          <li key={c.label}>
            <strong>{c.label}</strong>
            <a href={c.url} {...(c.url.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {"who" in c ? `${c.who}: ` : ""}{c.display}
            </a>
          </li>
        ))}
        {emailOrder(managementFirst).map((e) => (
          <li key={e.address} className="contact-email">
            <strong>{e.label}</strong>
            <a href={e.url}>{e.address}</a>
            {compact ? null : <span className="muted">{e.note}</span>}
          </li>
        ))}
        {withFounder ? (
          <li>
            <strong>{FOUNDER.label}</strong>
            <span>
              {FOUNDER.name},{" "}
              <a className="linkedin-link" href={FOUNDER.url} target="_blank" rel="noopener noreferrer">
                <LinkedInIcon />{FOUNDER.linkText}
              </a>
            </span>
          </li>
        ) : null}
        {compact ? null : (
          <li>
            <strong>Follow Munshi</strong>
            <SocialLinks labelled />
          </li>
        )}
      </ul>
    </section>
  );
}
