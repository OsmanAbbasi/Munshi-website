import { SELLER_TERMS_VERSION } from "../../../lib/accounts/text";
import { TERMS, TERMS_EFFECTIVE, TERMS_INTRO } from "../../../lib/accounts/terms";
import { pageMeta } from "../../../lib/seo";

export const metadata = pageMeta({ path: "/seller/terms", title: "Seller terms", description: TERMS_INTRO });

export default function SellerTermsPage() {
  return (
    <section className="container section account-page terms-page">
      <h1>Munshi Mart Seller Terms</h1>
      <p className="muted">
        Version {SELLER_TERMS_VERSION} · Effective {TERMS_EFFECTIVE}
      </p>
      <p>{TERMS_INTRO}</p>
      {TERMS.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          {section.blocks.map((block, index) =>
            "list" in block ? (
              <ul key={index}>
                {block.list.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p key={index}>{block.text}</p>
            ),
          )}
        </section>
      ))}
    </section>
  );
}
