// A Konnect partner's logo, only Munshi's own partner-logo pictures (set by an admin, for real partners).
export function partnerLogo(value: unknown): string | null {
  return typeof value === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.(?:co|in)\/storage\/v1\/object\/public\/store-brand\/partner_logo-[0-9a-f-]{36}\.webp$/.test(value) ? value : null;
}
