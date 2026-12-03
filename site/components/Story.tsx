"use client";

// The story, one sticky stage from orbit to the street:
//   0 hero (3D globe, dark) · 1 Egypt (globe) · then a crossfade into MapLibre over Esri imagery,
//   sharp at every zoom: 2 the line · 3 the dive film (plays once, then glides on) · 4 train ·
//   5 walk · 6 catchment · 7 demand pillars · 8 real streets · 9 the 44 points.
// The map stage is created once (early, while the hero shows) and never destroyed.

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GlobeScene } from "@/lib/orbit/scene";
import type { MapStage } from "@/lib/city/stage";
import { loadFacts, type CityFacts } from "@/lib/city/facts";
import { asset } from "@/lib/assets";
import { reducedMotion, webglOk } from "@/lib/motion";
import { smooth } from "@/lib/orbit/geo3";
import { useChapters } from "./useChapters";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { Avatar, IBike, IClock, IMap, IPeople, IPin, IRoute, IStation, IWalk, IChart } from "./Icons";
import { BC, fill, fmt } from "@/lib/content";

const STILL_AFTER_MS = 6000;
const CH_VIDEO = 3, CH_TRAIN = 4;

export default function Story() {
  const { t, lang } = useLang();
  const c = t.city;
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), mapEl = useRef<HTMLDivElement>(null);
  const globeLayer = useRef<HTMLDivElement>(null), mapLayer = useRef<HTMLDivElement>(null), videoLayer = useRef<HTMLDivElement>(null);
  const videoEl = useRef<HTMLVideoElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const hud = useRef<Record<string, HTMLElement | null>>({});
  const globe = useRef<GlobeScene | null>(null), stage = useRef<MapStage | null>(null);
  const [facts, setFacts] = useState<CityFacts | null>(null);
  const [video, setVideo] = useState<{ src: string | null; poster: string | null }>({ src: null, poster: null });
  const played = useRef(false);
  const factsRef = useRef<CityFacts | null>(null);
  factsRef.current = facts;

  useEffect(() => {
    const section = root.current!;
    const setMode = (m: "live" | "static") => section.setAttribute("data-mode", m);
    let gone = false, slow = 0;
    loadFacts().then((f) => { if (!gone) setFacts(f); }).catch(() => {});
    Promise.all([asset("video/hero-dive.mp4"), asset("video/hero-dive.jpg")]).then(([src, poster]) => { if (!gone) setVideo({ src, poster }); });
    if (reducedMotion() || !webglOk()) { setMode("static"); document.body.classList.add("ready"); return () => { gone = true; }; }

    const startMap = () => {
      if (stage.current || gone) return;
      import("@/lib/city/stage").then(({ createMapStage }) => {
        if (gone || stage.current) return;
        const s = createMapStage(mapEl.current!);
        stage.current = s;
        s.ready.then(() => { if (!gone) section.setAttribute("data-map", "ready"); });
        s.onFrame((i) => {
          const h = hud.current, f = factsRef.current;
          const put = (el: HTMLElement | null, xy: { x: number; y: number; on: boolean }) => {
            if (!el) return;
            el.style.opacity = xy.on ? "1" : "0";
            if (xy.on) el.style.transform = `translate3d(${xy.x.toFixed(1)}px, ${xy.y.toFixed(1)}px, 0)`;
          };
          put(h.chip, i.walker); put(h.from, i.from); put(h.to, i.to);
          put(h.line, i.line); put(h.walkAB, i.walkAB); put(h.bikeAB, i.bikeAB);
          if (h.time && i.walker.on) { const sec = Math.round(i.walker.sec); h.time.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; }
          if (h.dist && i.walker.on) h.dist.textContent = `${fmt(i.walker.m / 1000, 2)} km`;
          if (h.count) h.count.textContent = String(i.points);
          void f;
        });
      }).catch(() => { /* the stills stand in */ });
    };

    slow = window.setTimeout(() => { if (!gone && section.getAttribute("data-mode") !== "live") setMode("static"); }, STILL_AFTER_MS);
    import("@/lib/orbit/scene").then(({ createGlobeScene }) => {
      if (gone) return;
      try {
        globe.current = createGlobeScene(canvas.current!, labels.current.filter(Boolean) as HTMLElement[]);
        globe.current.ready.then(() => {
          if (gone) return;
          clearTimeout(slow); setMode("live"); document.body.classList.add("ready");
          // The map loads right after the globe, and warms its tiles while the hero is read.
          (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300)))(startMap);
        });
      } catch { setMode("static"); startMap(); }
    }).catch(() => { if (!gone) { setMode("static"); document.body.classList.add("ready"); } });
    // A reader who lands deep in the page (a link, a reload) gets the map at once.
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) startMap(); }, { rootMargin: "0px" });
    const deep = section.querySelectorAll("[data-ch]")[2];
    if (deep) io.observe(deep);
    return () => { gone = true; clearTimeout(slow); io.disconnect(); globe.current?.dispose(); stage.current?.dispose(); globe.current = null; stage.current = null; };
  }, []);

  // The film plays once, then the page glides on to the train chapter and the last frame holds.
  useEffect(() => {
    const v = videoEl.current;
    if (!v) return;
    const onEnd = () => {
      played.current = true;
      // Only glide on if the reader is still watching (not if they already scrolled past).
      if (Number(videoLayer.current?.style.opacity || 0) < 0.5) return;
      const ch = root.current?.querySelectorAll<HTMLElement>("[data-ch]")[CH_TRAIN];
      if (!ch) return;
      const r = ch.getBoundingClientRect(), y = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
      const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o: object) => void } }).__lenis;
      if (lenis) lenis.scrollTo(y, { duration: 2.2, easing: (x: number) => 1 - Math.pow(1 - x, 3) });
      else window.scrollTo({ top: y, behavior: reducedMotion() ? "auto" : "smooth" });
    };
    v.addEventListener("ended", onEnd);
    return () => v.removeEventListener("ended", onEnd);
  }, [video.src]);

  useChapters(root, (p, on) => {
    const g = globe.current, s = stage.current;
    // Globe → map crossfade at Egypt scale, before the globe's texture would go soft.
    const m = smooth(1.25, 1.7, p);
    if (globeLayer.current) globeLayer.current.style.opacity = String(1 - m);
    if (mapLayer.current) mapLayer.current.style.opacity = String(m);
    g?.setActive(on && m < 0.999);
    g?.setProgress(Math.max(0, Math.min(2, p + 0.1)));
    s?.setActive(on && m > 0.001);
    s?.setProgress(Math.max(0, p));
    // Film overlay
    const a = smooth(CH_VIDEO - 0.6, CH_VIDEO - 0.2, p) * (1 - smooth(CH_VIDEO + 0.3, CH_VIDEO + 0.65, p));
    if (videoLayer.current) videoLayer.current.style.opacity = a.toFixed(3);
    const v = videoEl.current;
    if (v) {
      if (a > 0.6 && v.paused && !v.ended && !played.current && on) v.play().catch(() => {});
      else if (a < 0.05 && !v.paused) v.pause();
    }
  });

  const L = BC.line, A = BC.access_gap, F = facts;
  const opened = new Date(L.opened + "T12:00:00Z").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const walkMin = F ? Math.round(F.walkMin) : 36;
  const setHud = (k: string) => (el: HTMLElement | null) => { hud.current[k] = el; };

  return (
    <section className="story" id="story" ref={root} data-mode="loading">
      <div className="stage">
        <div className="stills" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => <div key={i} className="still" data-i={i} />)}
        </div>
        <div className="layer-globe" ref={globeLayer}>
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
        <div className="layer-map" ref={mapLayer} style={{ opacity: 0 }}>
          <div ref={mapEl} className="map" />
          <div className="map-shade" aria-hidden="true" />
          <div className="hud" aria-hidden="true">
            <div className="pin pin-from" ref={setHud("from")}><span><IStation size={14} />{c.from}</span></div>
            <div className="pin pin-to" ref={setHud("to")}><span><IPin size={14} />{c.to}</span></div>
            <div className="walker-chip" ref={setHud("chip")}><IWalk size={16} /><b ref={setHud("time")}>00:00</b><span ref={setHud("dist")}>0.00 km</span></div>
            <div className="len-chip lc-line" ref={setHud("line")}>{c.c4l[0]} · {F ? fmt(F.cbdLineB) : "…"} m</div>
            <div className="len-chip lc-walk" ref={setHud("walkAB")}><IWalk size={14} />{F ? fmt(F.cbdWalkB) : "…"} m</div>
            <div className="len-chip lc-bike" ref={setHud("bikeAB")}><IBike size={14} />{F ? fmt(F.cbdBikeB) : "…"} m</div>
          </div>
        </div>
        <div className="layer-video" ref={videoLayer} style={{ opacity: 0 }}>
          {video.src ? <video ref={videoEl} src={video.src} poster={video.poster ?? undefined} muted playsInline preload="auto" />
            : <div className="video-still" style={video.poster ? { backgroundImage: `url(${video.poster})` } : undefined} />}
          <span className="ai-tag">{t.handoff.ai}</span>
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
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IMap size={16} /></i>{t.egypt.kicker}</p>
            <h2 className="ch-h">{t.egypt.h}</h2>
            <p>{fill(t.egypt.p, { opened, hours: lang === "ar" ? "6 صباحًا إلى 6 مساءً" : L.hours })}</p>
            <dl className="ch-stats">
              <div><dt><IStation size={15} />{t.egypt.stations}</dt><dd>{L.stations}</dd></div>
              <div><dt><IPeople size={15} />{t.egypt.capacity}</dt><dd>{fmt(L.capacity_per_day)}</dd></div>
              <div><dt><IPeople size={15} />{t.egypt.riders}</dt><dd className="amber">~{fmt(L.riders_per_day)}</dd></div>
              <div><dt><IChart size={15} />{t.egypt.used}</dt><dd className="teal">{L.utilization_pct}%</dd></div>
            </dl>
            <p className="src"><Label text={L.label} /> {t.source}: {L.source}</p>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IRoute size={16} /></i>{t.cairo.kicker}</p>
            <h2 className="ch-h">{t.cairo.h}</h2>
            <p>{fill(t.cairo.p, { units: fmt(A.r3_units), residents: fmt(A.r3_residents), walk: A.r3_walk_to_station_min, auc: fmt(A.auc_students), giu: fmt(A.giu_students) })}</p>
            <p className="src"><Label text={A.label} /> {lang === "ar" ? "دراسة جدوى الفريق" : "Team business case"}</p>
          </div>
        </div>

        <div className="ch ch-video" data-ch><div className="ch-in" /></div>

        <div className="ch" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IStation size={16} /></i>{c.c0k}</p>
            <h2 className="ch-h">{c.c0h}</h2>
            <p>{c.c0p}</p>
            <p className="src"><Label text="OBSERVED" /> OpenStreetMap · GlobalBuildingAtlas · Esri</p>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IClock size={16} /></i>{c.c1k}</p>
            <h2 className="ch-h">{fill(c.c1h, { min: walkMin })}</h2>
            <p>{fill(c.c1p, { m: F ? fmt(F.walkM) : "2,908", min: walkMin })}</p>
            <figure className="bubble">
              <Avatar size={46} />
              <div>
                <blockquote>{fill(c.quote, { walk: walkMin, bike: F ? Math.round(F.bikeMin) : 12 })}</blockquote>
                <figcaption><b>{c.persona}</b> · <Label text="ILLUSTRATIVE" title={c.personaTag} /> {c.personaTag}</figcaption>
              </div>
            </figure>
            <p className="muted small">{fill(c.c1b, { bike: F ? fmt(F.bikeMin, 1) : "11.6" })}</p>
            <p className="src"><Label text="DERIVED" /> OSM walk graph · demo_routes</p>
          </div>
        </div>

        <div className="ch ch-xtall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IWalk size={16} /></i>{c.c2k}</p>
            <h2 className="ch-h">{c.c2h}</h2>
            <p>{fill(c.c2p, { area: F ? fmt(F.isoArea15, 2) : "…", share: F ? fmt(F.isoShare) : "…" })}</p>
            <ul className="legend">
              <li><i className="lg-circle" />{c.c2l[0]}</li>
              <li><i className="lg-hatch" />{lang === "ar" ? "لا يصلها أحد سيرًا" : "not reachable on foot"}</li>
              {[5, 10, 15, 25].map((m, i) => <li key={m}><i className="lg-iso" data-b={m} />{c.c2l[i + 1]}</li>)}
            </ul>
            <p className="src"><Label text="DERIVED" /> isochrones_monorail_east {lang === "ar" ? "(حواف منعّمة للعرض)" : "(edges smoothed for display)"}</p>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IPeople size={16} /></i>{c.c3k}</p>
            <h2 className="ch-h">{c.c3h}</h2>
            <p>{fill(c.c3p, { cells: F ? fmt(F.cells) : "…" })}</p>
            <div className="pillar-key" aria-hidden="true"><i style={{ height: 10 }} /><i style={{ height: 22 }} /><i style={{ height: 38 }} /><span>{c.c3l}</span></div>
            <p className="src"><Label text="DERIVED" /> WorldPop · census · TfC survey</p>
            <a className="gis-link" href="/map/"><IMap size={16} />{c.mapBtn} <span aria-hidden="true">→</span></a>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IBike size={16} /></i>{c.c4k}</p>
            <h2 className="ch-h">{fill(c.c4h, { line: F ? fmt(F.cbdLineB) : "…", bikeKm: F ? fmt(F.cbdBikeB / 1000, 1) : "…" })}</h2>
            <div className="three-len">
              <div><i className="tl-line" /><span>{c.c4l[0]}</span><b>{F ? fmt(F.cbdLineB) : "…"} m</b></div>
              <div><i className="tl-walk" /><span>{c.c4l[1]}</span><b>{F ? fmt(F.cbdWalkB) : "…"} m</b></div>
              <div><i className="tl-bike" /><span>{c.c4l[2]}</span><b>{F ? fmt(F.cbdBikeB) : "…"} m</b></div>
            </div>
            <p>{fill(c.c4p, { line: F ? fmt(F.cbdLineB) : "…", walk: F ? fmt(F.cbdWalkB) : "…", bike: F ? fmt(F.cbdBikeB) : "…" })}</p>
            <p className="src"><Label text="DERIVED" /> {c.c4n}</p>
          </div>
        </div>

        <div className="ch ch-tall" data-ch>
          <div className="ch-in card-f">
            <p className="kicker"><i className="kic"><IPin size={16} /></i>{c.c5k}</p>
            <h2 className="ch-h">{c.c5h}</h2>
            <p>{c.c5p}</p>
            <div className="pts-count"><b ref={setHud("count")}>44</b><span>/ 44</span></div>
            <ul className="legend"><li><i className="lg-gold" />{c.c5g}</li><li><i className="lg-dim" />{c.c5o}</li></ul>
            <a className="btn btn-primary" href="/map/"><span>{c.mapBtn}</span><i aria-hidden="true">→</i></a>
            <p className="src"><Label text="DERIVED" /> railhop_points.geojson</p>
          </div>
        </div>
      </div>
    </section>
  );
}
