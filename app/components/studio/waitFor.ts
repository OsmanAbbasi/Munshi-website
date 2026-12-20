// Waits for a dashboard request (search, AI picture, "Check with Studio"). Studio picks requests up
// within a few seconds, before its next waiting picture; an AI picture or a sample with background removal can take
// up to a minute or two on the host. Gives up asking after 3 minutes (the request itself still finishes).
import { studioRequest } from "../../seller/dashboard/studio-actions";
import type { RequestView } from "../../../lib/studio/model";

export async function waitForRequest(id: string, { every = 2000, limit = 180_000, onUpdate }: { every?: number; limit?: number; onUpdate?: (view: RequestView) => void } = {}):
  Promise<{ ok: true; data: RequestView } | { ok: false; error: string }> {
  const until = Date.now() + limit;
  while (Date.now() < until) {
    const result = await studioRequest(id);
    if (!result.ok) return result;
    onUpdate?.(result.data);
    if (result.data.status === "done" || result.data.status === "failed") return result;
    await new Promise((resolve) => setTimeout(resolve, every));
  }
  return { ok: false, error: "timeout" };
}
