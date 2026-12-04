"use client";

// Language: English first, Arabic with right-to-left layout. The choice is remembered per
// browser (a convenience only; the page works without storage).

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { COPY, type Copy, type Lang } from "@/lib/content";

const Ctx = createContext<{ lang: Lang; t: Copy; toggle: () => void }>({ lang: "en", t: COPY.en, toggle: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("railhop-lang"); } catch { /* no storage */ }
    const params = new URLSearchParams(location.search);
    // ?clean=1 hides the text and chrome (used to render the fallback stills from the live stages).
    if (params.get("clean") === "1") document.documentElement.classList.add("clean");
    // ?video=1: for screen recording (no nav, attributions or badges; slower scroll pacing).
    if (params.get("video") === "1") document.documentElement.classList.add("video");
    const q = params.get("lang");
    const l = (q || saved) === "ar" ? "ar" : "en";
    if (l !== "en") setLang(l); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  useEffect(() => {
    const h = document.documentElement;
    h.lang = lang; h.dir = COPY[lang].dir;
    try { localStorage.setItem("railhop-lang", lang); } catch { /* no storage */ }
    window.dispatchEvent(new Event("railhop-lang"));
  }, [lang]);
  const toggle = useCallback(() => setLang((l) => (l === "en" ? "ar" : "en")), []);
  return <Ctx.Provider value={{ lang, t: COPY[lang], toggle }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);
