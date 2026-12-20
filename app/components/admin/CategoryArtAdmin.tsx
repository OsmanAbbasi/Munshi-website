"use client";
// The admin "Categories" screen. One row per taxonomy family: upload or replace its picture (square,
// at least 400 x 400, stored at 600 x 600), remove it, and choose a tint. Previewed as the homepage card.
import { useState, useTransition } from "react";
import ImageUpload from "../media/ImageUpload";
import { errorText } from "../../../lib/accounts/text";
import type { Tint } from "../../../lib/category-art-model";
import { saveCategoryArt } from "../../admin/category-actions";

export type ArtRow = { family_slug: string; image_url: string | null; tint: Tint | null };
type Family = { slug: string; name: string; tagline: string; symbol: string };
const TINTS: [Tint, string][] = [["green", "Green (default)"], ["deep_green", "Deep green"], ["dark_gold", "Dark gold"]];

function FamilyRow({ family, row }: { family: Family; row: ArtRow | undefined }) {
  const [image, setImage] = useState<string | null>(row?.image_url || null);
  const [tint, setTint] = useState<Tint>(row?.tint || "green");
  const [message, setMessage] = useState<{ error?: string; ok?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const changed = image !== (row?.image_url || null) || tint !== (row?.tint || "green");
  const save = () => start(async () => {
    setMessage(null);
    const result = await saveCategoryArt(family.slug, image, tint === "green" && !image ? null : tint);
    setMessage(result.ok ? { ok: true } : { error: result.error });
  });
  return (
    <section className="dashboard-card category-art-row">
      <div className="category-art-preview family-grid" aria-label={`${family.name}: card preview`}>
        <div className="family-card">
          <span className={`family-art tint-${tint}`} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- the uploaded 600 x 600 WebP */}
            {image ? <img src={image} alt="" /> : <span className="family-symbol">{family.symbol}</span>}
          </span>
          <strong>{family.name}</strong>
          <small>{family.tagline}</small>
        </div>
      </div>
      <div className="category-art-controls">
        <h2>{family.name}</h2>
        <ImageUpload purpose="category_art" label="Picture" initial={image} onChange={setImage} />
        <label>Tint
          <select className="input" value={tint} onChange={(e) => setTint(e.target.value as Tint)}>
            {TINTS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
        <div className="banner-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={busy || !changed}>{busy ? "Saving…" : "Save"}</button>
        </div>
        {message?.error ? <p className="form-error" role="alert">{errorText(message.error)}</p> : null}
        {message?.ok ? <p className="muted" role="status">Saved. The homepage shows it now.</p> : null}
      </div>
    </section>
  );
}

export default function CategoryArtAdmin({ families, art }: { families: Family[]; art: ArtRow[] }) {
  const bySlug = new Map(art.map((row) => [row.family_slug, row]));
  return (
    <>
      <section className="dashboard-card banner-notes">
        <h2>Category pictures</h2>
        <ul>
          <li>Use product cut-outs or simple illustrations on plain backgrounds (a transparent background shows the tint).</li>
          <li>Square, at least 400 × 400; stored at 600 × 600. No outside company&rsquo;s logo unless it is a real partner.</li>
          <li>Without a picture, the card shows its icon, larger, on the tint.</li>
        </ul>
      </section>
      {families.map((family) => <FamilyRow key={family.slug} family={family} row={bySlug.get(family.slug)} />)}
    </>
  );
}
