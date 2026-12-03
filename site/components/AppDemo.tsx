"use client";

// Chapter 6: the app. It is a real standalone web app at /app/, so the site shows its own
// screens (from the app's e2e run) cycling with the demo steps, and sends people to the app.

import { useEffect, useRef, useState } from "react";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { IPhone, IChart, IArrow } from "./Icons";

// One screen per demo step (Compare, Conditions, Book & scan, Return, Owner, Missions, EN↔AR)
const SHOTS = ["08-routes", "09-routes-closure", "14-scan", "18-receipt", "24-owner", "21-missions-verified", "06-home"];

export default function AppDemo() {
  const { t, lang } = useLang();
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [have, setHave] = useState(false);
  const [near, setNear] = useState(false);
  const hover = useRef(false);

  useEffect(() => {
    fetch("/app-shots/manifest.json").then((r) => (r.ok ? r.json() : { n: 0 })).then((m) => setHave(m.n > 0)).catch(() => {});
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "80% 0px" });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => { if (!hover.current) setStep((s) => (s + 1) % t.app.steps.length); }, 3200);
    return () => clearInterval(id);
  }, [t.app.steps.length]);

  // The last step shows the other language's screen; the others follow the page language.
  const src = (i: number) => `/app-shots/phone-${i === SHOTS.length - 1 ? (lang === "ar" ? "en" : "ar") : lang}-${SHOTS[i]}.webp`;

  return (
    <section className="appdemo light" id="app" ref={root}>
      <div className="app-grid">
        <div className="app-copy" data-reveal>
          <p className="kicker"><i className="kic"><IPhone size={16} /></i>{t.app.kicker}</p>
          <h2 className="sec-h">{t.app.h}</h2>
          <p className="sec-p">{t.app.p}</p>
          <div className="app-ctas">
            <a className="btn btn-primary btn-lg" href="/app/?demo=1" target="_blank" rel="noopener"><span>{t.app.open}</span><i aria-hidden="true">↗</i></a>
            <a className="btn btn-ghost btn-lg" href="/app/ops/" target="_blank" rel="noopener"><IChart size={18} /><span>{t.app.ops}</span><i aria-hidden="true">↗</i></a>
          </div>
          <p className="app-install"><IPhone size={16} />{t.app.install}</p>
          <ol className="app-steps" onMouseLeave={() => { hover.current = false; }}>
            {t.app.steps.map(([h, p], i) => (
              <li key={i} data-on={i === step} onMouseEnter={() => { hover.current = true; setStep(i); }}>
                <span className="as-n">{i + 1}</span>
                <div><b>{h}</b><span>{p}</span></div>
              </li>
            ))}
          </ol>
        </div>
        <div className="shots" data-reveal>
          <div className="shot-stack">
            {have && near ? SHOTS.map((_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src(i)} alt={`${t.app.steps[i][0]}: ${t.app.steps[i][1]}`} data-on={i === step}
                loading="lazy" decoding="async" width={390} height={844} />
            )) : (
              <div className="shot-empty"><IPhone size={40} /><span>{t.app.open}</span></div>
            )}
          </div>
          <div className="shot-dots">{SHOTS.map((_, i) => <button key={i} aria-label={t.app.steps[i][0]} data-on={i === step} onClick={() => setStep(i)} />)}</div>
          <p className="shot-note"><Label text="SIMULATED" /> {t.app.shotsNote}</p>
          <a className="shot-ops" href="/app/ops/" target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {have && near && <img src={`/app-shots/desktop-${lang}-ops-final.webp`} alt={t.app.ops} loading="lazy" decoding="async" width={1440} height={900} />}
            <span>{t.app.ops} <IArrow size={16} /></span>
          </a>
        </div>
      </div>
    </section>
  );
}
