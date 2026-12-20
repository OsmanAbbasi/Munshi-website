import Link from "next/link";
import ContactSection from "../components/ContactSection";
import RevealOnScroll from "../components/RevealOnScroll";
import SceneBackground from "../components/SceneBackground";
import { ABOUT_TEXT as T, RECOGNITION } from "../../lib/site-text";
import { pageMeta } from "../../lib/seo";

export const metadata = pageMeta({ path: "/about", title: T.title, description: T.intro });

function AwardIcon() {
  return (
    <svg className="award-icon" width="40" height="40" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
      <path d="M12 13v4M8.5 20h7M10 17h4l.5 3h-5l.5-3Z" />
    </svg>
  );
}

// The About page: every block of text sits in a glass
// panel over the fixed background picture (see SceneBackground and .about-scene in globals.css).
export default function AboutPage() {
  return (
    <div className="scene about-scene">
      <SceneBackground photo />
      <RevealOnScroll />
      <div className="container about-page">
        <header className="about-hero">
          <div className="glass-panel about-hero-panel">
            <h1>{T.title}</h1>
            <p className="about-tagline">{T.tagline}</p>
            <p>{T.intro}</p>
          </div>
        </header>

        <div className="about-grid two">
          <section className="glass-panel" data-reveal aria-labelledby="about-mission">
            <h2 id="about-mission">{T.missionTitle}</h2>
            <p>{T.mission}</p>
          </section>
          <section className="glass-panel" data-reveal aria-labelledby="about-vision">
            <h2 id="about-vision">{T.visionTitle}</h2>
            <p>{T.vision}</p>
          </section>
        </div>

        <section className="about-block" aria-labelledby="about-what">
          <h2 id="about-what" className="glass-panel about-label" data-reveal>{T.whatTitle}</h2>
          <div className="about-grid three">
            {T.what.map((item) => (
              <Link key={item.name} href={item.href} className="glass-panel about-card-link" data-reveal>
                <h3>{item.name}</h3>
                <p>{item.text}</p>
                <span className="about-more" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="about-block" aria-labelledby="about-how">
          <h2 id="about-how" className="glass-panel about-label" data-reveal>{T.howTitle}</h2>
          <ol className="about-grid three about-steps">
            {T.how.map((step, i) => (
              <li key={step.title} className="glass-panel" data-reveal>
                <span className="about-step-number" aria-hidden="true">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="about-block" aria-labelledby="about-values">
          <h2 id="about-values" className="glass-panel about-label" data-reveal>{T.valuesTitle}</h2>
          <div className="about-grid two">
            {T.values.map((v) => (
              <div key={v.title} className="glass-panel" data-reveal>
                <h3>{v.title}</h3>
                <p>{v.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel about-recognition" data-reveal aria-labelledby="about-recognition">
          <AwardIcon />
          <div>
            <h2 id="about-recognition">{T.recognitionTitle}</h2>
            <p>{RECOGNITION}</p>
          </div>
        </section>

        <section className="glass-panel about-leadership" data-reveal aria-labelledby="about-leadership">
          <h2 id="about-leadership">{T.leadershipTitle}</h2>
          <p>{T.leadership}</p>
        </section>

        <ContactSection heading={T.contactTitle} withFounder className="glass-panel" reveal />
      </div>
    </div>
  );
}
