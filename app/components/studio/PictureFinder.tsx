"use client";
// Picture search and AI pictures for listings (every store, Studio on or off). The same search order as
// on WhatsApp (saved results, Serper, SerpApi, SearXNG, Pexels, Unsplash), run by Studio; each search counts one
// picture search and each AI picture one AI picture, after the store confirms. Found pictures are fetched by Studio and
// shown from the store's private folder. A picture goes into a product, or (Studio on) into a Studio batch.
import { useState } from "react";
import { studioGenerate, studioSearch, studioUse } from "../../seller/dashboard/studio-actions";
import { waitForRequest } from "./waitFor";
import ProductPicker from "./ProductPicker";
import { STUDIO_ERRORS, STUDIO_TEXT, type FoundPicture, type UsageItem } from "../../../lib/studio/model";
import { errorText } from "../../../lib/accounts/text";

const message = (code: string) => STUDIO_ERRORS[code] || errorText(code);
type Phase = { step: "idle" } | { step: "confirm"; kind: "search" | "generate" } | { step: "waiting"; note: string } | { step: "error"; error: string };

export default function PictureFinder({ usage, studioOn, exempt = false, onAddToBatch, initialPictures = [], initialQuery = "" }: {
  usage: UsageItem[]; studioOn: boolean; exempt?: boolean;
  onAddToBatch?: (picture: FoundPicture) => void;
  /** Development preview only. */
  initialPictures?: FoundPicture[]; initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [pictures, setPictures] = useState<FoundPicture[]>(initialPictures);
  const [cursor, setCursor] = useState<number | null>(null);
  const [counts, setCounts] = useState(() => Object.fromEntries(usage.map((u) => [u.key, u])) as Record<string, UsageItem>);
  const [placing, setPlacing] = useState<FoundPicture | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const left = (key: string) => { const u = counts[key]; return exempt || !u ? null : Math.max(0, u.limit - u.used); };
  const none = (kind: "search" | "generate") => left(kind === "search" ? "image_searches" : "ai_generations") === 0;

  async function run(kind: "search" | "generate", more = false) {
    setNotice(null);
    setPhase({ step: "waiting", note: kind === "search" ? "Searching…" : "Making an AI picture (about 30 seconds)…" });
    const queued = kind === "search" ? await studioSearch(query, more ? cursor || 0 : 0) : await studioGenerate(query);
    if (!queued.ok) return setPhase({ step: "error", error: queued.error });
    if (!queued.data.allowed || !queued.data.request_id) return setPhase({ step: "error", error: queued.data.reason || "unavailable" });
    const key = kind === "search" ? "image_searches" : "ai_generations";
    if (queued.data.used != null && counts[key]) setCounts((c) => ({ ...c, [key]: { ...c[key], used: queued.data.used! } }));
    const result = await waitForRequest(queued.data.request_id, { every: 2000 });
    if (!result.ok) return setPhase({ step: "error", error: result.error });
    if (result.data.status === "failed") return setPhase({ step: "error", error: result.data.error === "limit" ? "limit" : "unavailable" });
    const found = result.data.pictures || [];
    if (!found.length) {
      // Nothing found: the search was given back.
      if (counts[key]) setCounts((c) => ({ ...c, [key]: { ...c[key], used: Math.max(0, c[key].used - 1) } }));
      setPhase({ step: "idle" });
      return setNotice(kind === "search" ? "No matching pictures found (this search wasn't counted). Try other words, or make an AI picture." : "No picture could be made (not counted).");
    }
    setPictures((list) => (more || kind === "generate" ? [...found, ...list] : found));
    setCursor(kind === "search" ? result.data.cursor ?? null : cursor);
    setPhase({ step: "idle" });
  }

  async function placeOn(productId: string, place: "first" | number, name: string) {
    const picture = placing; if (!picture) return;
    setPlacing(null); setNotice(null);
    const result = await studioUse({ path: picture.path, product_id: productId, place });
    setNotice(result.ok ? `Added to "${name}". "Restore old pictures" undoes it.` : message(result.error));
  }

  const confirmText = (kind: "search" | "generate") => {
    const key = kind === "search" ? "image_searches" : "ai_generations"; const n = left(key);
    const what = kind === "search" ? "picture searches" : "AI pictures";
    if (n === 0) return `You have no ${what} left today. ${STUDIO_ERRORS.limit}`;
    return `${kind === "search" ? "Search" : "Make an AI picture"} for "${query.trim()}"? ${n === null ? `This uses 1 of your ${what}.` : `This uses 1 of your ${n} ${what} left today.`}`;
  };
  const busy = phase.step === "waiting";
  return (
    <section className="dashboard-card studio-finder" aria-labelledby="studio-finder">
      <h2 id="studio-finder">Find or make a picture</h2>
      <p className="muted">For a product without a good photo. {STUDIO_TEXT.responsible}</p>
      <form className="studio-inline-form" onSubmit={(e) => { e.preventDefault(); if (query.trim().length >= 2) setPhase({ step: "confirm", kind: "search" }); }}>
        <input className="input" type="search" value={query} maxLength={160} onChange={(e) => { setQuery(e.target.value); setPhase({ step: "idle" }); }} placeholder="Product name and model, e.g. Anker 20W charger" aria-label="Product name" disabled={busy} />
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || query.trim().length < 2}>Find pictures</button>
        <button className="btn btn-outline btn-sm" type="button" disabled={busy || query.trim().length < 2} onClick={() => setPhase({ step: "confirm", kind: "generate" })}>Make an AI picture</button>
      </form>
      {exempt ? null : <p className="muted studio-small">Left today: {left("image_searches") ?? "–"} picture searches · {left("ai_generations") ?? "–"} AI pictures.</p>}
      {phase.step === "confirm" ? (
        <div className="studio-confirm" role="alertdialog" aria-label="Confirm">
          <p>{confirmText(phase.kind)}</p>
          {none(phase.kind) ? null : <button type="button" className="btn btn-primary btn-sm" onClick={() => run(phase.kind)}>Yes, {phase.kind === "search" ? "search" : "make it"}</button>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPhase({ step: "idle" })}>Cancel</button>
        </div>
      ) : null}
      {phase.step === "waiting" ? <p role="status" className="studio-waiting">{phase.note}</p> : null}
      {phase.step === "error" ? <p className="form-error" role="alert">{message(phase.error)}</p> : null}
      {notice ? <p className="studio-saved" role="status">{notice}</p> : null}
      {pictures.length ? (
        <ul className="studio-found">
          {pictures.map((p) => (
            <li key={p.path}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.url ? <img src={p.url} alt={p.title || (p.source === "generated" ? "AI picture" : "Found picture")} loading="lazy" /> : <span className="thumb-empty" />}
              <p className="studio-small">{p.source === "generated" ? <strong>AI picture.</strong> : null} {p.source === "generated" ? STUDIO_TEXT.generated : STUDIO_TEXT.found}</p>
              {p.source === "found" ? (
                <p className="muted studio-small">
                  {p.title ? `${p.title}. ` : ""}{p.credit ? `Photo: ${p.credit}. ` : ""}{p.license || "Reuse rights not confirmed"}.
                  {p.source_url ? <> <a href={p.source_url} target="_blank" rel="noopener noreferrer nofollow">Source<span className="visually-hidden"> (opens in a new tab)</span></a></> : null}
                </p>
              ) : null}
              <div className="studio-actions">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setPlacing(p)}>Use on a product</button>
                {studioOn && onAddToBatch ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onAddToBatch(p); setNotice("Added to your Studio pictures above."); }}>Edit in Studio</button> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {pictures.some((p) => p.source === "found") && cursor !== null && cursor < 5 ? (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run("search", true)}>More pictures (uses 1 search)</button>
      ) : null}
      {placing ? <ProductPicker mode="place" onPlace={placeOn} onClose={() => setPlacing(null)} /> : null}
    </section>
  );
}
