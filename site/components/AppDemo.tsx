"use client";

// Chapter 6: the app in a phone frame. The live demo (/app/?demo=1) loads in an iframe when it
// is reachable; otherwise the frame shows a still with the demo steps.

import { useEffect, useRef, useState } from "react";
import { useLang } from "./Lang";
import { Mark } from "./Logo";

export default function AppDemo() {
  const { t } = useLang();
  const root = useRef<HTMLElement>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fetch("/app/", { method: "GET", cache: "no-store" })
        .then(async (r) => { const html = r.ok ? await r.text() : ""; setLive(/RAILHOP/i.test(html) && !/could not be found/i.test(html)); })
        .catch(() => setLive(false));
    }, { rootMargin: "60% 0px" });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => (s + 1) % t.app.steps.length), 3400);
    return () => clearInterval(id);
  }, [t.app.steps.length]);

  return (
    <section className="appdemo light" id="app" ref={root}>
      <div className="app-grid">
        <div className="app-copy" data-reveal>
          <p className="kicker">{t.app.kicker}</p>
          <h2 className="sec-h">{t.app.h}</h2>
          <p className="sec-p">{t.app.p}</p>
          <ol className="app-steps">
            {t.app.steps.map(([h, p], i) => (
              <li key={i} data-on={i === step} onMouseEnter={() => setStep(i)}>
                <span className="as-n">{i + 1}</span>
                <div><b>{h}</b><span>{p}</span></div>
              </li>
            ))}
          </ol>
          <a className="btn btn-primary" href="/app/?demo=1"><span>{t.app.open}</span><i aria-hidden="true">→</i></a>
        </div>
        <div className="phone-wrap" data-reveal>
          <div className="phone">
            <div className="phone-notch" />
            <div className="phone-screen">
              {live ? (
                <iframe src="/app/?demo=1" title="RAILHOP app, guided demo" loading="lazy" allow="camera" />
              ) : (
                <div className="phone-still">
                  <div className="demo-band">{t.app.demo}</div>
                  <div className="ps-head"><Mark size={40} /><b>RAILHOP</b></div>
                  <div className="ps-step" key={step}>
                    <span className="as-n">{step + 1}</span>
                    <b>{t.app.steps[step][0]}</b>
                    <p>{t.app.steps[step][1]}</p>
                  </div>
                  <div className="ps-dots">{t.app.steps.map((_, i) => <i key={i} data-on={i === step} />)}</div>
                  <p className="ps-note">{live === null ? "…" : t.app.still}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
