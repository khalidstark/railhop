"use client";

import { useLang } from "./Lang";
import { Wordmark } from "./Logo";

export default function Cta() {
  const { t } = useLang();
  return (
    <>
      <section className="cta" id="try">
        <div className="cta-in" data-reveal="stagger">
          <Wordmark />
          <h2>{t.cta.h}</h2>
          <p>{t.cta.p}</p>
          <div className="cta-btns">
            <a className="btn btn-primary btn-lg" href="/app/?demo=1"><span>{t.cta.app}</span><i aria-hidden="true">→</i></a>
            <a className="btn btn-ghost btn-lg" href="/map/"><span>{t.cta.map}</span><i aria-hidden="true">→</i></a>
          </div>
        </div>
      </section>
      <footer className="foot">
        <div className="foot-in">
          <div>
            <Wordmark />
            <p className="foot-team">{t.cta.team}</p>
            <p className="foot-note">{t.cta.note}</p>
          </div>
          <div>
            <h3>{t.cta.credits}</h3>
            <ul>{t.cta.creditList.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        </div>
      </footer>
    </>
  );
}
