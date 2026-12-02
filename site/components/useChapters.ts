"use client";

// The scroll loop shared by the sticky stages (globe, city): reads the story position from the
// section's [data-ch] chapters, fades and lifts the chapter text around the screen's middle,
// and tells the caller whether the stage is on screen. Adapted from almatafi's useOrbitStage.

import { useEffect, type RefObject } from "react";
import { reducedMotion } from "@/lib/motion";

export type ChapterTick = (p: number, onStage: boolean) => void;

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function useChapters(root: RefObject<HTMLElement | null>, onTick: ChapterTick) {
  useEffect(() => {
    const section = root.current!;
    const still = reducedMotion();
    const chapters = Array.from(section.querySelectorAll<HTMLElement>("[data-ch]"));
    let raf = 0, key = "", pStr = "", off: boolean | null = null, step = -1;
    const looks = chapters.map(() => "");

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const vh = window.innerHeight, mid = vh * 0.5, rect = section.getBoundingClientRect();
      const onStage = rect.bottom > 0 && rect.top < vh;
      const k = onStage ? `${rect.top}|${rect.height}|${vh}|${window.innerWidth}` : "off";
      if (k === key) return;
      key = k;
      const rs = chapters.map((el) => el.getBoundingClientRect());
      // p = i + how far chapter i's middle has passed the screen's middle, in chapter heights.
      let p = -0.5;
      rs.forEach((r, i) => { if (r.top <= mid) p = i + (mid - r.top) / r.height - 0.5; });
      if (rs.length && rs[0].top > mid) p = -0.5 - Math.min(1, (rs[0].top - mid) / vh);
      onTick(p, onStage);
      if (!still && onStage) {
        rs.forEach((r, i) => {
          const c = (r.top + r.height / 2 - mid) / (vh * 0.62);
          const a = clamp(1.25 - Math.abs(c) * 1.15).toFixed(3), y = (c * -26).toFixed(1), look = `${a}|${y}`;
          const inner = chapters[i].firstElementChild as HTMLElement | null;
          if (inner && looks[i] !== look) { looks[i] = look; inner.style.opacity = a; inner.style.transform = `translate3d(0, ${y}px, 0)`; }
        });
      }
      const s = Math.max(0, Math.min(chapters.length - 1, Math.round(p)));
      if (s !== step) { step = s; section.setAttribute("data-step", String(s)); }
      const ps = p.toFixed(3);
      if (ps !== pStr) { pStr = ps; section.style.setProperty("--p", ps); }
      if (off !== !onStage) { off = !onStage; section.toggleAttribute("data-offstage", off); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
