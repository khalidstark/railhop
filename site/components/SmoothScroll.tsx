"use client";

// Smooth scrolling (Lenis) and the scroll-driven reveals, from almatafi's setup. Lenis eases the
// wheel (first easing), the stages ease their own progress toward it (second easing).
//   [data-reveal]          fades and lifts in once (opacity + transform only, so it stays on the compositor)
//   [data-reveal="stagger"] the same for each direct child, one after another
//   [data-parallax]        drifts against the scroll inside its parent (images, video)
//   [data-draw]            SVG paths inside draw themselves as the element scrolls in
//   video[autoplay][loop]  plays only while near the screen (reduced motion too: it autoplayed there before)
// Nothing is hidden without JS, and reduced motion gets the plain page.

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { reducedMotion } from "@/lib/motion";

export default function SmoothScroll() {
  useEffect(() => {
    // Looping films keep decoding off screen otherwise; pause them until they come within 200 px.
    const films = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }), { rootMargin: "200px 0px" });
    document.querySelectorAll<HTMLVideoElement>("video[autoplay][loop]").forEach((v) => films.observe(v));
    if (reducedMotion()) return () => films.disconnect();
    gsap.registerPlugin(ScrollTrigger);
    const video = /[?&]video=1/.test(location.search);
    const lenis = new Lenis({ lerp: video ? 0.05 : 0.085, wheelMultiplier: video ? 0.6 : 0.9, smoothWheel: true, anchors: { offset: 0 } });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // No filter blur: it repaints the whole layer every frame, and the big ones hold videos, charts and photos.
      const enter = { y: 0, opacity: 1, duration: 1.15, ease: "power3.out" };
      const from = { y: 46, opacity: 0 };
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        const targets = el.dataset.reveal === "stagger" ? Array.from(el.children) : [el];
        gsap.fromTo(targets, from, { ...enter, stagger: 0.12, scrollTrigger: { trigger: el, start: "top 86%", once: true } });
      });
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const amt = Number(el.dataset.parallax || 10);
        gsap.fromTo(el, { yPercent: -amt }, { yPercent: amt, ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
      });
      gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
        const to = Number(el.dataset.count), d = Number(el.dataset.dec || 0), o = { v: 0 };
        const sign = el.dataset.sign === "1";
        const show = (v: number) => (sign ? (v < 0 ? "−" : v > 0 ? "+" : "") : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
        gsap.to(o, { v: to, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 88%", once: true },
          onUpdate: () => { el.textContent = show(o.v); }, onStart: () => { el.textContent = show(0); } });
      });
      gsap.utils.toArray<HTMLElement>("[data-bar-y]").forEach((el) => {
        gsap.fromTo(el, { scaleY: 0 }, { scaleY: 1, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 95%", once: true } });
      });
      gsap.utils.toArray<HTMLElement>("[data-bar]").forEach((el) => {
        gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 1.3, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
      });
      gsap.utils.toArray<HTMLElement>("[data-draw]").forEach((el) => {
        el.querySelectorAll<SVGPathElement>("path[data-len]").forEach((p) => {
          const len = p.getTotalLength();
          gsap.fromTo(p, { strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDashoffset: 0, ease: "none",
            scrollTrigger: { trigger: el, start: "top 80%", end: "top 25%", scrub: 0.6 },
            onComplete: () => { if (p.dataset.dash) p.style.strokeDasharray = p.dataset.dash; } });
        });
      });
    });

    return () => {
      films.disconnect();
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return null;
}
