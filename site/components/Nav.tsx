"use client";

import { useEffect, useRef } from "react";
import { useLang } from "./Lang";
import { Mark } from "./Logo";
import { IMap } from "./Icons";

export default function Nav() {
  const { t, toggle } = useLang();
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0, last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const first = document.querySelector(".light");
      const light = first ? first.getBoundingClientRect().top < 40 : false;
      const end = document.querySelector(".cta");
      const dark = end ? end.getBoundingClientRect().top < 40 : false;
      const scrolled = window.scrollY > 40;
      const k = `${light && !dark}|${scrolled}`;
      if (k !== last) { last = k; el.current!.dataset.light = String(light && !dark); el.current!.dataset.scrolled = String(scrolled); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <header className="nav" ref={el}>
      <a className="nav-brand" href="#top" aria-label="RAILHOP home"><Mark size={30} /><span>RAILHOP</span></a>
      <nav className="nav-links" aria-label="Sections">
        <a href="#story">{t.nav.story}</a><a href="#analysis">{t.nav.analysis}</a><a href="#solution">{t.nav.solution}</a>
        <a href="#app">{t.nav.app}</a><a href="#business">{t.nav.business}</a>
        <a className="nav-gis" href="/map/"><IMap size={16} />{t.nav.gis}</a>
      </nav>
      <div className="nav-end">
        <button className="lang-btn" onClick={toggle} aria-label={t.nav.langLabel}>{t.nav.lang}</button>
        <a className="btn btn-sm btn-primary" href="/app/?demo=1"><span>{t.nav.try}</span><i aria-hidden="true">→</i></a>
      </div>
    </header>
  );
}
