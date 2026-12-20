// The store's returns policy, always visible on its store page (full) and on
// product pages (a summary). The text is the store's own (contact details are refused when it is saved);
// change-of-mind returns are the store's choice.
import Link from "next/link";
import type { ReturnPolicy } from "../../lib/catalog-model";

const SUMMARY = 220;

export default function ReturnsPolicy({ policy, summary = false, storeHref }: { policy: ReturnPolicy | null; summary?: boolean; storeHref?: string }) {
  const text = policy?.return_policy?.trim() || "";
  const short = summary && text.length > SUMMARY ? `${text.slice(0, SUMMARY).trimEnd()}…` : text;
  return (
    <section className={`returns-policy${summary ? " is-summary" : ""}`} id={summary ? undefined : "returns"} aria-labelledby={summary ? undefined : "returns-title"}>
      {summary ? <h2 className="returns-heading">Returns</h2> : <h2 id="returns-title">Returns policy</h2>}
      {text ? (
        <p className="returns-text">{short}</p>
      ) : (
        <p className="returns-text muted">This store hasn&rsquo;t added a returns policy yet. Ask Munshi before you order.</p>
      )}
      <p className="returns-mind">
        {policy?.change_of_mind_returns
          ? "Change-of-mind returns: accepted by this store."
          : "Change-of-mind returns: not accepted by this store."}
      </p>
      {summary && storeHref && text.length > SUMMARY ? <Link href={`${storeHref}#returns`}>Read the full policy</Link> : null}
    </section>
  );
}
