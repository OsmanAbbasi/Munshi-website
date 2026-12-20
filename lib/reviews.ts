import "server-only";
// Public ratings and reviews, read with the anonymous key from the public views
// and summaries only: filtered text, short buyer names ("Ali K."), no order or buyer ids.
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { fixtureMode } from "./catalog";
import { isPublicId } from "./catalog-model";

export type StoreRating = {
  count: number;
  average: number;
  positivePct: number | null;
  stars: [number, number, number, number, number]; // 5, 4, 3, 2, 1
  // Delivery has its own average, separate from the store rating.
  delivery: { count: number; average: number } | null;
};
export type PublicReview = {
  id: string;
  rating: number;
  deliveryRating?: number | null;
  comment: string | null;
  textHidden: boolean;
  buyerName: string;
  productName?: string | null;
  photos: string[];
  createdAt: string;
  edited: boolean;
  reply: { body: string; createdAt: string } | null;
  notes: { body: string; createdAt: string }[];
};

/** "New seller" until a store has at least this many ratings. */
export const NEW_SELLER_BELOW = 3;

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Catalog is not configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** A review photo's public link (paths are photos/<buyer>/<upload>.webp in review-photos). */
export function reviewPhotoUrl(path: unknown): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || typeof path !== "string" || !/^photos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/.test(path)) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/review-photos/${path}`;
}

const text = (value: unknown, max = 1000) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);
type Row = Record<string, unknown>;

export function reviewFromRow(row: Row): PublicReview {
  const reply = row.reply as Row | null;
  const notes = Array.isArray(row.notes) ? (row.notes as Row[]) : [];
  return {
    id: String(row.id),
    rating: Math.min(5, Math.max(1, Number(row.rating) || 1)),
    deliveryRating: Number(row.delivery_rating) >= 1 && Number(row.delivery_rating) <= 5 ? Number(row.delivery_rating) : null,
    comment: text(row.comment),
    textHidden: row.text_hidden === true,
    buyerName: text(row.buyer_name, 60) || "Munshi Mart buyer",
    productName: text(row.product_name, 200),
    photos: (Array.isArray(row.photos) ? row.photos : []).map(reviewPhotoUrl).filter((u): u is string => Boolean(u)).slice(0, 3),
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    edited: Boolean(row.edited_at),
    reply: reply && text(reply.body) ? { body: text(reply.body) as string, createdAt: String(reply.created_at || "") } : null,
    notes: notes.map((n) => ({ body: text(n.body, 500) || "", createdAt: String(n.created_at || "") })).filter((n) => n.body),
  };
}

export function storeRatingFromRow(row: Row | null): StoreRating | null {
  const count = Number(row?.total_ratings);
  if (!row || !Number.isInteger(count) || count < 1) return null;
  const star = (n: number) => Math.max(0, Number(row[`star_${n}`]) || 0);
  return {
    count,
    average: Number(row.average) || 0,
    positivePct: row.positive_pct == null ? null : Number(row.positive_pct),
    stars: [star(5), star(4), star(3), star(2), star(1)],
    delivery: Number(row.delivery_total) > 0 ? { count: Number(row.delivery_total), average: Number(row.delivery_average) || 0 } : null,
  };
}

// Local demo mode only (never on the live site): sample ratings so the pages can be checked.
const DEMO: Row[] = [
  { id: "d1", rating: 5, delivery_rating: 4, comment: "Packed well and arrived in two days. Exactly as described.", buyer_name: "Ali K.", created_at: "2026-11-20T10:00:00Z",
    reply: { body: "Thank you, Ali! Hope to serve you again.", created_at: "2026-11-21T09:00:00Z" }, notes: [] },
  { id: "d2", rating: 4, comment: "Good product. Delivery took a little longer than expected.", buyer_name: "Sana", created_at: "2026-11-18T10:00:00Z", reply: null, notes: [] },
  { id: "d3", rating: 2, comment: null, text_hidden: true, buyer_name: "Bilal A.", created_at: "2026-11-15T10:00:00Z", reply: null,
    notes: [{ body: "Munshi hid this comment because it included personal details. The rating still counts.", created_at: "2026-11-16T10:00:00Z" }] },
];

export const getStoreRating = cache(async (sellerId: string): Promise<StoreRating | null> => {
  if (!isPublicId(sellerId)) return null;
  if (fixtureMode()) return { count: 12, average: 4.4, positivePct: 83, stars: [7, 3, 1, 1, 0], delivery: { count: 10, average: 4.1 } };
  try {
    const { data } = await client().from("seller_rating_summary").select("total_ratings,average,positive_pct,star_1,star_2,star_3,star_4,star_5,delivery_total,delivery_average")
      .eq("seller_id", sellerId).abortSignal(AbortSignal.timeout(6000)).maybeSingle();
    return storeRatingFromRow(data as Row | null);
  } catch {
    return null;
  }
});

export const getStoreReviews = cache(async (sellerId: string, limit = 10): Promise<PublicReview[]> => {
  if (!isPublicId(sellerId)) return [];
  if (fixtureMode()) return DEMO.map(reviewFromRow);
  try {
    const { data } = await client().from("public_seller_reviews").select("id,rating,delivery_rating,comment,text_hidden,buyer_name,created_at,edited_at,reply,notes")
      .eq("seller_id", sellerId).order("created_at", { ascending: false }).limit(limit).abortSignal(AbortSignal.timeout(6000));
    return (data || []).map((r) => reviewFromRow(r as Row));
  } catch {
    return [];
  }
});

export const getProductReviews = cache(async (productId: string, limit = 10): Promise<PublicReview[]> => {
  if (!isPublicId(productId)) return [];
  if (fixtureMode()) return DEMO.slice(0, 2).map(reviewFromRow);
  try {
    const { data } = await client().from("public_product_reviews").select("id,rating,comment,photos,text_hidden,buyer_name,product_name,created_at,edited_at,reply,notes")
      .eq("product_id", productId).order("created_at", { ascending: false }).limit(limit).abortSignal(AbortSignal.timeout(6000));
    return (data || []).map((r) => reviewFromRow(r as Row));
  } catch {
    return [];
  }
});
