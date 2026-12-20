import Link from "next/link";
import type { Metadata } from "next";
import ConnectForm from "../components/ConnectForm";
import ContactSection from "../components/ContactSection";
import ConnectCoin from "../components/ConnectCoin";
import SceneBackground from "../components/SceneBackground";
import { MunshiMonogram } from "../components/MunshiLogo";
import { maskedPhone } from "../../lib/accounts/model";
import { anonClient, currentAccount } from "../../lib/accounts/session";
import { CONNECT_TEXT as T, NAMES, POWERED_BY } from "../../lib/site-text";
import { clip, pageMeta } from "../../lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/connect",
  title: `${NAMES.connect.name}: ${NAMES.connect.description}`,
  description: clip(T.intro[0]),
});
export const dynamic = "force-dynamic";

// What Munshi Connect does, the tiers (features only, never
// limit numbers), setup, questions, the request form, and the management number first.
// Design: dark green with golden lines and dots behind the whole
// page, the M coin beside the hero copy, and the tiers as dark glass cards.
export default async function ConnectPage() {
  const account = await currentAccount();
  const client = account ? anonClient(account.accessToken) : null;
  const { data: buyer } = client && account
    ? await client.from("buyers").select("display_name").eq("auth_user_id", account.userId).maybeSingle()
    : { data: null };
  return (
    <div className="scene connect-scene">
    <SceneBackground />
    <section className="container section connect-page">
      <div className="connect-hero">
        <div className="connect-hero-copy">
          <p className="powered-by">{POWERED_BY}</p>
          <h1>
            {NAMES.connect.name} <small className="name-description">{NAMES.connect.description}</small>
          </h1>
          <div className="connect-banners">
            {T.banners.map((b) => <p key={b} className="notice">{b}</p>)}
          </div>
          {T.intro.map((p) => <p key={p}>{p}</p>)}
        </div>
        <ConnectCoin />
      </div>

      <div className="tier-section">
      {/* A large flat M behind the tiers; decorative. */}
      <MunshiMonogram className="tier-watermark" />
      <div className="tier-grid">
        {T.tiers.map((tier) => (
          <article key={tier.name} className={`tier-card dashboard-card${tier.featured ? " tier-featured" : ""}`}>
            <h2>{tier.name}</h2>
            <p className="tier-price">{tier.price}</p>
            <ul>
              {tier.features.map((f) => (
                <li key={f.text}>
                  {f.text}
                  {f.website ? <span className="rollout-label">{T.rollout}</span> : null}
                </li>
              ))}
            </ul>
            <p className="muted">{T.fairUse}</p>
            <a className="btn btn-outline btn-sm" href="#join">{T.talk}</a>
          </article>
        ))}
      </div>
      </div>
      <p className="muted connect-charges">{T.messageCharges}</p>

      <section className="dashboard-card">
        <h2>{T.stepsTitle}</h2>
        <ol className="connect-steps">{T.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>

      <section className="dashboard-card">
        <h2>{T.faqTitle}</h2>
        <dl className="faq-list">
          {T.faq.map((item) => (
            <div key={item.q}><dt>{item.q}</dt><dd>{item.a}</dd></div>
          ))}
        </dl>
      </section>

      <section className="dashboard-card" id="join">
        <h2>{T.formTitle}</h2>
        <p className="muted">{T.formIntro}</p>
        {account ? (
          <ConnectForm phone={maskedPhone(account.phone)} name={buyer?.display_name || null} />
        ) : (
          <>
            <p>{T.signInFirst}</p>
            <Link className="btn btn-primary" href="/signin?next=/connect">{T.signIn}</Link>
          </>
        )}
      </section>

      <ContactSection managementFirst />
    </section>
    </div>
  );
}
