import "server-only";
// Cached data for the Konnect hero: the catalogue service's
// Konnect store list, cached so the hero never adds a service call per visit.
import { unstable_cache } from "next/cache";
import { callAccounts } from "./accounts/service";

export type KonnectStore = { slug: string; name: string; host: string };
export type KonnectSample = { name: string; price: number; store: string };
export type KonnectHub = { stores: KonnectStore[]; samples: KonnectSample[] };

/**
 * Munshi Konnect's graphic data: the stores on Konnect (enabled and agreed) and a few real products
 * with their real name and price. Refreshed every 5 minutes; a failure is never cached.
 */
export const getKonnectHub = unstable_cache(
  async (): Promise<KonnectHub> => {
    const result = await callAccounts<{ stores: KonnectStore[]; samples?: KonnectSample[] }>("konnect/stores", {});
    if (!result.ok) throw new Error("Konnect stores unavailable");
    const valid = (s: KonnectSample) => typeof s?.name === "string" && Number.isFinite(s?.price) && s.price > 0;
    return { stores: result.data.stores || [], samples: (result.data.samples || []).filter(valid).slice(0, 4) };
  },
  ["konnect-hub-v1"],
  { revalidate: 300 },
);

export async function konnectHub(): Promise<KonnectHub | null> {
  try { return await getKonnectHub(); } catch { return null; }
}
