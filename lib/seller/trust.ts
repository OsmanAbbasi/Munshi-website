// The Verified badge as the store sees it, and the labels shared by the store's
// "Get verified" page and the admin panel.
export type Criterion = { key: "identity" | "delivered" | "ratings" | "disputes" | "age"; met: boolean; value: number | boolean; target: number | boolean; count?: number; min_count?: number };
export type Progress = { criteria: Criterion[]; eligible: boolean; verified: boolean; revoked: boolean; revoked_note: string | null };
export type VerificationRequest = { id: string; status: "pending" | "checked" | "rejected"; decision_note: string | null; submitted_at: string; decided_at: string | null };
export type SellerTrust = {
  progress: Progress;
  request: VerificationRequest | null;
  badge: { verified: boolean; updated_at: string | null; reason: { missing?: string[]; revoked?: boolean } | null; identity_checked: boolean; identity_checked_at: string | null } | null;
  disputes: { lost: number; last_12_months: number; note: string | null } | null;
  business_types: string[];
};

export const BUSINESS_TYPES: Record<string, string> = {
  shop: "Shop or market stall",
  home: "Home-based business",
  online: "Online only",
  wholesale: "Wholesale or distributor",
  other: "Other",
};

/** One line per criterion: what it asks for and where the store stands. */
export function criterionText(c: Criterion): { label: string; progress: string } {
  switch (c.key) {
    case "identity":
      return { label: "Identity checked by Munshi (a short WhatsApp video call)", progress: c.met ? "Checked" : "Not checked yet" };
    case "delivered":
      return { label: "At least 7 delivered orders", progress: `${c.value} of 7` };
    case "ratings":
      return { label: "At least 90% positive ratings, from at least 5 ratings", progress: `${c.count ?? 0} ${c.count === 1 ? "rating" : "ratings"}, ${c.value}% positive` };
    case "disputes":
      return { label: "No order dispute lost in the last 90 days", progress: c.met ? "None lost" : `${c.value} lost` };
    case "age":
      return { label: "Store at least 30 days old", progress: `${c.value} ${c.value === 1 ? "day" : "days"}` };
  }
}

export const MISSING_TEXT: Record<string, string> = {
  identity: "identity not checked",
  delivered: "fewer than 7 delivered orders",
  ratings: "positive ratings below 90% or fewer than 5 ratings",
  disputes: "a dispute lost in the last 90 days",
  age: "store younger than 30 days",
};

export const STRIKE_TEXT: Record<string, string> = {
  warning: "Warning and a public Munshi note",
  ranking: "Lower ranking in search",
  suspension: "7-day suspension",
  review: "Flagged for review (permanent removal)",
};
