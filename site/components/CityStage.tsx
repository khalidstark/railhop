"use client";

// Chapters 3–4: the city stage. Lazy: MapLibre, three.js and the data load only when the
// section comes within a screen and a half. Without WebGL or with reduced motion, stills
// (renders of this same stage) stand in, one per chapter.

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { CityStage as Stage } from "@/lib/city/stage";
import { loadFacts, type CityFacts } from "@/lib/city/facts";
import { reducedMotion, webglOk } from "@/lib/motion";
import { useChapters } from "./useChapters";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { fill, fmt } from "@/lib/content";

const STILLS = 6;

export default function CityStage() {
  const { t } = useLang();
  const c = t.city;
  const root = useRef<HTMLElement>(null), mapEl = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null), timer = useRef<HTMLElement>(null), dist = useRef<HTMLElement>(null);
  const fromEl = useRef<HTMLDivElement>(null), toEl = useRef<HTMLDivElement>(null), count = useRef<HTMLElement>(null);
  const stage = useRef<Stage | null>(null);
  const [facts, setFacts] = useState<CityFacts | null>(null);

  useEffect(() => {
    const section = root.current!;
    const setMode = (m: string) => section.setAttribute("data-mode", m);
    let gone = false;
    loadFacts().then((f) => { if (!gone) setFacts(f); }).catch(() => {});
    if (reducedMotion() || !webglOk()) { setMode("static"); return () => { gone = true; }; }
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting) || stage.current) return;
      io.disconnect();
      import("@/lib/city/stage").then(({ createCityStage }) => {
        if (gone) return;
        try {
          const s = createCityStage(mapEl.current!);
          stage.current = s;
          s.ready.then(() => { if (!gone) setMode("live"); });
          s.onFrame((i) => {
            const walkOn = i.walker.on;
            if (chip.current) {
              chip.current.style.transform = `translate3d(${i.walker.x.toFixed(1)}px, ${i.walker.y.toFixed(1)}px, 0)`;
              chip.current.style.opacity = walkOn ? "1" : "0";
            }
            const f = stage.current ? i.walk : 0;
            const fs = factsRef.current;
            if (fs && timer.current && dist.current) {
              const sec = Math.round(fs.walkMin * 60 * f);
              timer.current.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
              dist.current.textContent = `${fmt((fs.walkM * f) / 1000, 2)} km`;
            }
            [[fromEl.current, i.from], [toEl.current, i.to]].forEach(([el, pt]) => {
              const e = el as HTMLDivElement | null, q = pt as { x: number; y: number };
              if (e) { e.style.transform = `translate3d(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px, 0)`; e.style.opacity = walkOn ? "1" : "0"; }
            });
            if (count.current) count.current.textContent = String(i.points);
          });
        } catch { setMode("static"); }
      }).catch(() => { if (!gone) setMode("static"); });
    }, { rootMargin: "300% 0px" });
    io.observe(section);
    return () => { gone = true; io.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, []);

  const factsRef = useRef<CityFacts | null>(null);
  factsRef.current = facts;

  useChapters(root, (p, on) => {
    stage.current?.setActive(on);
    stage.current?.setProgress(p);
  });

  const F = facts;
  const walkMin = F ? Math.round(F.walkMin) : 36;
  return (
    <section className="city" id="analysis" ref={root} data-mode="loading">
      <div className="stage city-stage">
        <div className="city-stills" aria-hidden="true">
          {Array.from({ length: STILLS }, (_, i) => <div key={i} className="city-still" data-i={i} />)}
        </div>
        <div ref={mapEl} className="city-map" />
        <div className="city-shade" aria-hidden="true" />
        <div className="city-hud" aria-hidden="true">
          <div className="pin pin-from" ref={fromEl}><span>{c.from}</span></div>
          <div className="pin pin-to" ref={toEl}><span>{c.to}</span></div>
          <div className="walker-chip" ref={chip}>
            <b ref={timer}>00:00</b><span ref={dist}>0.00 km</span>
          </div>
        </div>
        <p className="city-loading">{c.loading}</p>
      </div>

      <div className="chapters">
        <div className="ch" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c0k}</p>
            <h2 className="ch-h">{c.c0h}</h2>
            <p>{c.c0p}</p>
            <p className="src"><Label text="OBSERVED" /> OpenStreetMap · GlobalBuildingAtlas</p>
          </div>
        </div>
        <div className="ch ch-tall" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c1k}</p>
            <h2 className="ch-h">{fill(c.c1h, { min: walkMin })}</h2>
            <p>{fill(c.c1p, { m: F ? fmt(F.walkM) : "2,908", min: walkMin })}</p>
            <p className="muted">{fill(c.c1b, { bike: F ? fmt(F.bikeMin, 1) : "11.6" })}</p>
            <p className="src"><Label text="DERIVED" /> OSM walk graph · demo_routes</p>
          </div>
        </div>
        <div className="ch" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c2k}</p>
            <h2 className="ch-h">{c.c2h}</h2>
            <p>{fill(c.c2p, { area: F ? fmt(F.isoArea15, 2) : "…", share: F ? fmt(F.isoShare) : "…" })}</p>
            <ul className="legend">
              <li><i className="lg-circle" />{c.c2l[0]}</li>
              {[5, 10, 15, 25].map((m, i) => <li key={m}><i className="lg-iso" data-b={m} />{c.c2l[i + 1]}</li>)}
            </ul>
            <p className="src"><Label text="DERIVED" /> isochrones_monorail_east</p>
          </div>
        </div>
        <div className="ch" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c3k}</p>
            <h2 className="ch-h">{c.c3h}</h2>
            <p>{fill(c.c3p, { cells: F ? fmt(F.cells) : "…" })}</p>
            <div className="ramp" aria-hidden="true"><span /><small>low</small><small>high</small></div>
            <p className="src"><Label text="DERIVED" /> WorldPop · census · TfC survey</p>
          </div>
        </div>
        <div className="ch" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c4k}</p>
            <h2 className="ch-h">{c.c4h}</h2>
            <p>{fill(c.c4p, { walk: F ? fmt(F.cbdWalkB) : "…", bike: F ? fmt(F.cbdBikeB) : "…" })}</p>
            <ul className="legend"><li><i className="lg-bike" />bike</li><li><i className="lg-walk" />walk</li></ul>
            <p className="muted small"><Label text="PRELIMINARY" /> {c.c4n}</p>
          </div>
        </div>
        <div className="ch ch-tall" data-ch>
          <div className="ch-in glass">
            <p className="kicker">{c.c5k}</p>
            <h2 className="ch-h">{c.c5h}</h2>
            <p>{c.c5p}</p>
            <div className="pts-count"><b ref={count}>44</b><span>/ 44</span></div>
            <ul className="legend"><li><i className="lg-a" />{c.c5a}</li><li><i className="lg-b" />{c.c5b}</li></ul>
            <a className="btn btn-ghost" href="/map/"><span>{c.mapBtn}</span><i aria-hidden="true">→</i></a>
            <p className="src"><Label text="DERIVED" /> railhop_points.geojson</p>
          </div>
        </div>
      </div>
    </section>
  );
}
