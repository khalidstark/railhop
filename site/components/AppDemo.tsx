"use client";

// Chapter 6: the app. It is a real standalone web app at /app/, so the site shows its real
// screens big (from the app's own test run) and sends people to it.

import { useEffect, useRef, useState } from "react";
import { useLang } from "./Lang";
import { IPhone, IMap } from "./Icons";

const SHOTS = ["08-routes", "09-routes-closure", "14-scan", "18-receipt", "24-owner", "21-missions-verified", "06-home"];

export default function AppDemo() {
  const { t, lang } = useLang();
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [have, setHave] = useState(false);
  const [near, setNear] = useState(false);

  useEffect(() => {
    fetch("/app-shots/manifest.json").then((r) => (r.ok ? r.json() : { n: 0 })).then((m) => setHave(m.n > 0)).catch(() => {});
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "80% 0px" });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => (s + 1) % SHOTS.length), 2800);
    return () => clearInterval(id);
  }, []);

  const src = (i: number) => `/app-shots/phone-${i === SHOTS.length - 1 ? (lang === "ar" ? "en" : "ar") : lang}-${SHOTS[i]}.webp`;
  const N = SHOTS.length;

  return (
    <section className="appdemo light" id="app" ref={root}>
      <div className="app2">
        <div className="app2-copy" data-reveal>
          <p className="kicker"><i className="kic"><IPhone size={16} /></i>{t.app.kicker}</p>
          <h2 className="sec-h">{t.simple.app.h}</h2>
          <p className="sec-p">{t.simple.app.p}</p>
          <div className="app-ctas">
            <a className="btn btn-primary btn-lg" href="/app/?demo=1" target="_blank" rel="noopener"><span>{t.app.open}</span><i aria-hidden="true">↗</i></a>
            <a className="btn btn-ghost btn-lg" href="/map/" target="_blank" rel="noopener"><IMap size={18} /><span>{t.simple.app.gis}</span><i aria-hidden="true">↗</i></a>
          </div>
          <p className="app-install"><IPhone size={16} />{t.app.install}</p>
        </div>
        <div className="app2-shots" data-reveal>
          {[-1, 0, 1].map((slot) => (
            <figure key={slot} className="a2" data-slot={slot}>
              {have && near ? SHOTS.map((_, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src(i)} alt={t.app.steps[i][0]} data-on={i === (step + slot + N) % N} loading="lazy" decoding="async" width={390} height={844} />
              )) : <div className="shot-empty"><IPhone size={40} /></div>}
            </figure>
          ))}
          <p className="a2-cap" key={step}><b>{t.app.steps[step][0]}</b></p>
        </div>
      </div>
    </section>
  );
}
