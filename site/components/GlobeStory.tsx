"use client";

// Chapters 1–2: the globe. Hero (Earth and the three data satellites), then Egypt, then the
// dive to Cairo where the real monorail track glows with its 22 stations.

import { useEffect, useRef } from "react";
import type { GlobeScene } from "@/lib/orbit/scene";
import { reducedMotion, webglOk } from "@/lib/motion";
import { useChapters } from "./useChapters";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { BC, fill, fmt } from "@/lib/content";

const STILL_AFTER_MS = 6000;

export default function GlobeStory() {
  const { t, lang } = useLang();
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const scene = useRef<GlobeScene | null>(null);

  useEffect(() => {
    const section = root.current!;
    const setMode = (m: "live" | "static") => section.setAttribute("data-mode", m);
    let gone = false, slow = 0;
    if (reducedMotion() || !webglOk()) setMode("static");
    else {
      slow = window.setTimeout(() => { if (!gone && section.getAttribute("data-mode") !== "live") setMode("static"); }, STILL_AFTER_MS);
      import("@/lib/orbit/scene").then(({ createGlobeScene }) => {
        if (gone) return;
        try {
          scene.current = createGlobeScene(canvas.current!, labels.current.filter(Boolean) as HTMLElement[]);
          scene.current.ready.then(() => { if (!gone) { clearTimeout(slow); setMode("live"); document.body.classList.add("ready"); } });
        } catch { setMode("static"); }
      }).catch(() => { if (!gone) setMode("static"); });
    }
    if (section.getAttribute("data-mode") === "static") document.body.classList.add("ready");
    return () => { gone = true; clearTimeout(slow); scene.current?.dispose(); scene.current = null; };
  }, []);

  useChapters(root, (p, on) => {
    scene.current?.setActive(on);
    // Slightly ahead of the text, and fully down at Cairo by the middle of its tall chapter.
    const x = p + 0.15;
    scene.current?.setProgress(Math.max(0, Math.min(3, x < 1.2 ? x : 1.2 + (x - 1.2) * 2)));
  });

  const L = BC.line, A = BC.access_gap;
  const opened = new Date(L.opened + "T12:00:00Z").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <section className="story" id="story" ref={root} data-mode="loading">
      <div className="stage">
        <div className="stage-static" aria-hidden="true" />
        <canvas ref={canvas} className="stage-gl" aria-label="Interactive globe: drag to spin" />
        <div className="stage-shade" aria-hidden="true" />
        <div className="sat-labels" aria-hidden="true">
          {t.hero.sats.map((s, i) => (
            <div key={i} className="sat-label" data-i={i} ref={(el) => { labels.current[i] = el; }}>
              <span className="sat-dot" /><b>{s}</b><small>{t.hero.satSrc[i]}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="chapters">
        <div className="ch ch-hero" data-ch>
          <div className="ch-in">
            <p className="kicker">{t.hero.kicker}</p>
            <h1 className="hero-h1"><span>{t.hero.h1a}</span> <em>{t.hero.h1b}</em></h1>
            <p className="lede">{t.hero.lede}</p>
            <p className="hero-hint"><span className="hint-dot" />{t.hero.hint}</p>
            <p className="hero-cap">{t.hero.cap}</p>
          </div>
          <div className="scroll-cue" aria-hidden="true"><span /></div>
        </div>

        <div className="ch" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{t.egypt.kicker}</p>
            <h2 className="ch-h">{t.egypt.h}</h2>
            <p>{fill(t.egypt.p, { opened, hours: lang === "ar" ? "6 صباحًا إلى 6 مساءً" : L.hours })}</p>
            <dl className="ch-stats">
              <div><dt>{t.egypt.stations}</dt><dd>{L.stations}</dd></div>
              <div><dt>{t.egypt.capacity}</dt><dd>{fmt(L.capacity_per_day)}</dd></div>
              <div><dt>{t.egypt.riders}</dt><dd className="amber">~{fmt(L.riders_per_day)}</dd></div>
              <div><dt>{t.egypt.used}</dt><dd className="teal">{L.utilization_pct}%</dd></div>
            </dl>
            <p className="src"><Label text={L.label} /> {t.source}: {L.source}</p>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{t.cairo.kicker}</p>
            <h2 className="ch-h">{t.cairo.h}</h2>
            <p>{fill(t.cairo.p, { units: fmt(A.r3_units), residents: fmt(A.r3_residents), walk: A.r3_walk_to_station_min, auc: fmt(A.auc_students), giu: fmt(A.giu_students) })}</p>
            <p className="src"><Label text={A.label} /> {lang === "ar" ? "دراسة جدوى الفريق" : "Team business case"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
