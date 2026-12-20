"use client";
// The store's readable link: /store/<link>. 3-40 characters, a-z, 0-9 and hyphens;
// once every 30 days. The old link keeps working (it redirects), so shared links never break.
import { useActionState, useState } from "react";
import { setStoreLink } from "../../review-actions";
import { errorText } from "../../../lib/accounts/text";

/** nextChange: when the link may next change (the server works it out), or null when it may change now. */
export default function StoreLinkForm({ slug, nextChange, site, readOnly }: { slug: string | null; nextChange: string | null; site: string; readOnly: boolean }) {
  const [state, action, pending] = useActionState(setStoreLink, {});
  const [value, setValue] = useState(slug || "");
  const current = state.slug || slug;
  const next = nextChange ? new Date(nextChange) : null;
  const locked = Boolean(next) && !state.done;
  const valid = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(value) && !value.includes("--");
  return (
    <section className="dashboard-card" id="store-link">
      <h2>Store link</h2>
      {current ? (
        <p>
          <a href={`/store/${current}`} target="_blank" rel="noopener noreferrer">{site.replace(/^https?:\/\//, "")}/store/{current} ↗</a>
        </p>
      ) : null}
      <form action={action} className="form-grid">
        <label>New link
          <span className="slug-input">
            <span className="muted">/store/</span>
            <input className={`input${value && !valid ? " input-invalid" : ""}`} name="slug" value={value} maxLength={40} disabled={readOnly || locked}
              onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} aria-describedby="slug-help" />
          </span>
        </label>
        <p className="muted" id="slug-help">
          3 to 40 letters (a–z), numbers and hyphens. You can change it once every 30 days; the old link keeps working.
          {locked && next ? ` Next change from ${next.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.` : ""}
        </p>
        <button className="btn btn-primary btn-sm" disabled={readOnly || locked || pending || !valid || value === current}>{pending ? "Saving…" : "Save link"}</button>
        {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
        {state.done ? <p className="muted" role="status">Saved. Your store is now at /store/{state.slug}.</p> : null}
      </form>
    </section>
  );
}
