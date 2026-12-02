"use client";

// Chapter 5: the solution, three steps over a small 3D scene (bike → point + owner bike → rebalancing hop).

import { useEffect, useRef, useState } from "react";
import { assets } from "@/lib/assets";
import type { BikeScene } from "@/lib/bikes";
import { webglOk } from "@/lib/motion";
import { useChapters } from "./useChapters";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { BC, fill } from "@/lib/content";

// Section art (generated, so always labelled "AI illustration").
const ART = ["chapter-network.webp", "chapter-owners.webp", "chapter-rebalance.webp"];

export default function Solution() {
  const { t } = useLang();
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), chip = useRef<HTMLDivElement>(null);
  const scene = useRef<BikeScene | null>(null);
  const [art, setArt] = useState<Set<string>>(new Set());
  useEffect(() => { assets().then(setArt); }, []);

  useEffect(() => {
    const section = root.current!;
    if (!webglOk()) { section.setAttribute("data-mode", "static"); return; }
    let gone = false, raf = 0;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting) || scene.current) return;
      io.disconnect();
      import("@/lib/bikes").then(({ createBikeScene }) => {
        if (gone) return;
        try { scene.current = createBikeScene(canvas.current!); section.setAttribute("data-mode", "live"); } catch { section.setAttribute("data-mode", "static"); }
        const tick = () => {
          raf = requestAnimationFrame(tick);
          const h = scene.current?.hop();
          if (h && chip.current) { chip.current.style.opacity = h.a.toFixed(2); chip.current.style.transform = `translate3d(${h.x.toFixed(0)}px, ${h.y.toFixed(0)}px, 0)`; }
        };
        raf = requestAnimationFrame(tick);
      });
    }, { rootMargin: "100% 0px" });
    io.observe(section);
    return () => { gone = true; io.disconnect(); cancelAnimationFrame(raf); scene.current?.dispose(); scene.current = null; };
  }, []);

  useChapters(root, (p, on) => {
    scene.current?.setActive(on);
    scene.current?.setStep(Math.max(0, Math.min(2, Math.round(p * 1.0))));
  });

  const N = BC.network, O = BC.owners;
  const vars = { bpp: N.bikes_per_point, points: N.points, bikes: N.bikes, share: O.cash_share_of_net_ride_revenue_pct, gate: O.add_owners_above_rides_per_vehicle_day };
  const labels = [N.label, O.label, "SIMULATED"];
  return (
    <section className="solution light" id="solution" ref={root} data-mode="loading">
      <header className="sec-head" data-reveal>
        <p className="kicker">{t.solution.kicker}</p>
        <h2 className="sec-h">{t.solution.h}</h2>
      </header>
      <div className="sol-grid">
        <div className="sol-stage">
          <div className="sol-sticky">
            <canvas ref={canvas} className="sol-gl" aria-hidden="true" />
            <div className="hop-chip" ref={chip} aria-hidden="true">{t.solution.hop}</div>
            <div className="sol-static" aria-hidden="true" />
          </div>
        </div>
        <ol className="sol-steps">
          {t.solution.steps.map((s, i) => (
            <li key={i} className="ch sol-step" data-ch>
              <div className="sol-card">
                {art.has(`images/${ART[i]}`) && (
                  <figure className="sol-art">
                    <img src={`/assets/images/${ART[i]}`} alt="" loading="lazy" decoding="async" />
                    <figcaption>{t.handoff.ai}</figcaption>
                  </figure>
                )}
                <span className="sol-n">0{i + 1}</span>
                <h3>{s.t}</h3>
                <p>{fill(s.p, vars)}</p>
                <p className="src"><Label text={labels[i]} />{i === 2 ? ` ${t.solution.sim}` : ""}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
