"use client";

// The handoff between the globe and the city: a crossfade through the hero dive film
// (assets/video/hero-dive.mp4, always labelled "AI illustration") or, until it exists, a still.

import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/assets";
import { reducedMotion } from "@/lib/motion";
import { useLang } from "./Lang";

export default function Handoff() {
  const { t } = useLang();
  const root = useRef<HTMLElement>(null), media = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<{ src: string | null; poster: string | null } | null>(null);

  useEffect(() => {
    Promise.all([asset("video/hero-dive.mp4"), asset("video/hero-dive.jpg")]).then(([src, poster]) => { if (src || poster) setVideo({ src, poster }); });
  }, []);

  useEffect(() => {
    const el = root.current!, m = media.current!, tx = text.current!;
    const still = reducedMotion();
    let raf = 0, last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < -10 || r.top > vh + 10) return;
      const x = Math.min(1, Math.max(0, (vh - r.top) / (r.height + vh)));
      const k = x.toFixed(3);
      if (k === last) return;
      last = k;
      // In over the first fifth, hold, out over the last fifth (into the city stage).
      const a = Math.min(1, x / 0.22, (1 - x) / 0.2);
      m.style.opacity = a.toFixed(3);
      if (!still) m.style.transform = `scale(${(1.14 - 0.14 * x).toFixed(4)})`;
      tx.style.opacity = Math.max(0, Math.min(1, (x - 0.25) / 0.15, (0.8 - x) / 0.12)).toFixed(3);
      const v = m.querySelector("video");
      if (v) { if (a > 0.05 && v.paused) v.play().catch(() => {}); else if (a <= 0.05 && !v.paused) v.pause(); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section className="handoff" ref={root} aria-label={t.handoff.title}>
      <div className="handoff-pin">
        <div className="handoff-media" ref={media}>
          {video?.src ? (
            <video src={video.src} poster={video.poster ?? undefined} muted playsInline loop preload="metadata" />
          ) : video?.poster ? (
            <div className="handoff-still" style={{ backgroundImage: `url(${video.poster})` }} aria-hidden="true" />
          ) : (
            <div className="handoff-still" aria-hidden="true" />
          )}
          {video && <span className="ai-tag">{t.handoff.ai}</span>}
        </div>
        <div className="handoff-text" ref={text}>
          <p className="kicker">{t.handoff.sub}</p>
          <h2>{t.handoff.title}</h2>
        </div>
      </div>
    </section>
  );
}
