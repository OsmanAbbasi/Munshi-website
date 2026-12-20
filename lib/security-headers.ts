// Security headers on every response, used by next.config.ts.
// The Content-Security-Policy holds only rules that cannot break a page: no framing by other sites (clickjacking), no
// <base> or plugin tricks. A script policy needs per-request nonces and is not set yet. Referrer-Policy is left to the
// browser default (strict-origin-when-cross-origin), so the /go/ and /g/ links keep their own "no-referrer".
export const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];
