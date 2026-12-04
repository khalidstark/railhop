"use client";

// Chapter 7: the business, in three screens: averages → real map → the optimised pilot; the
// pilot on the line; how it grows. Figures come from the business case and the optimiser output
// (labels kept, small). The full detail sits in a collapsed "Details" block at the end.

import { useEffect, useRef, useState } from "react";
import { useLang } from "./Lang";
import BusinessDetails from "./BusinessDetails";
import { IArrow, IBike, ICoin, IPeople, IPin, IStar } from "./Icons";
import { BC, OPT, OPT_STATIONS, STATIONS_ORDER, fill, fmt } from "@/lib/content";

function Money({ v }: { v: number }) {
  return <span data-count={v} data-sign="1">{(v < 0 ? "−" : "+") + fmt(Math.abs(v))}</span>;
}

export default function Business() {
  const { t, lang } = useLang();
  const b = t.simple.biz;
  const C = OPT.runs.Base.C_optimised_pilot, B = OPT.runs.Base.B_real_map_44_points, U = BC.university;
  const vals = [BC.financials_monthly_egp.bikes_only.Base, B.net_month, C.net_month];
  const labels = [BC.financials_monthly_egp.label, "MODEL OUTPUT", "MODEL OUTPUT"];
  const bikes = Object.fromEntries(OPT_STATIONS.filter((r) => r.scenario === "Base" && r.open_in_pilot === 1).map((r) => [r.station_id, r.bikes_A + r.bikes_B]));
  const payback = Math.round(C.capex / C.net_month);
  const [open, setOpen] = useState(false);

  return (
    <section className="business light" id="business">
      {/* 1 · averages → real map → pilot */}
      <div className="bz bz-1">
        <p className="kicker" data-reveal>{b.k}</p>
        <h2 className="sec-h bz-h" data-reveal>{b.h1}</h2>
        <ol className="bz-steps" data-reveal="stagger">
          {vals.map((v, i) => (
            <li key={i} className={`bz-card${i === 2 ? " hero" : ""}${v < 0 ? " neg" : ""}`}>
              <span className="bz-n">{i === 2 ? <IStar size={16} /> : i + 1}</span>
              <b className="bz-v"><Money v={v} /></b>
              <span className="bz-u">{b.unit}</span>
              <p>{b.steps[i]}</p>
              <small className="bz-l">{labels[i]}</small>
              {i < 2 && <i className="bz-arrow" aria-hidden="true"><IArrow size={22} /></i>}
            </li>
          ))}
        </ol>
      </div>

      {/* 2 · the pilot on the line */}
      <div className="bz bz-2">
        <h2 className="sec-h bz-h" data-reveal>{b.h2}</h2>
        <p className="sec-p" data-reveal>{b.s2}</p>
        <PilotLine bikes={bikes} lang={lang} more={b.more} />
        <ul className="pilot-list">
          {STATIONS_ORDER.filter((x) => bikes[x.id]).map((x) => <li key={x.id}><i /><b>{lang === "ar" ? x.ar : x.name}</b><span><IBike size={16} />{bikes[x.id]}</span></li>)}
        </ul>
        <dl className="bz-stats" data-reveal="stagger">
          <div><dd><span data-count={C.points}>{C.points}</span></dd><dt>{b.stats[0]}</dt></div>
          <div><dd><span data-count={C.bikes}>{C.bikes}</span></dd><dt>{b.stats[1]}</dt></div>
          <div><dd>{fmt(C.capex / 1000)}k</dd><dt>{b.stats[2]}</dt></div>
          <div><dd>{b.year}</dd><dt>{b.stats[3]} ({payback} {lang === "ar" ? "شهرًا" : "months"})</dt></div>
        </dl>
        <p className="bz-foot">MODEL OUTPUT · {b.label}</p>
      </div>

      {/* 3 · how it grows */}
      <div className="bz bz-3">
        <h2 className="sec-h bz-h" data-reveal>{b.h3}</h2>
        <ol className="grow" data-reveal="stagger">
          {b.grow.map((g, i) => (
            <li key={i}>
              <span className="gi">{[<IPeople key="p" size={26} />, <IPin key="i" size={26} />, <IBike key="b" size={26} />, <ICoin key="c" size={26} />][i]}</span>
              <span className="gn">{i}</span>
              <b>{g}</b>
              <span>{b.growS[i]}</span>
            </li>
          ))}
        </ol>
        <p className="bz-uni" data-reveal>{fill(b.uni, { n: U.subscribers_to_close_gap, pass: U.pass_egp_month })} <small>{U.label}</small></p>
      </div>

      <details className="bz-details" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>{b.details}</summary>
        {open && <BusinessDetails />}
      </details>
    </section>
  );
}

/** The west end of the line (stations 1–10) with the six pilot stations in gold and their bikes. */
function PilotLine({ bikes, lang, more }: { bikes: Record<string, number>; lang: string; more: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  const st = STATIONS_ORDER.slice(0, 9);
  const W = 1560, x0 = 90, x1 = 1170;
  const pos = (i: number) => { const x = x0 + ((x1 - x0) * i) / (st.length - 1); return { x, y: 190 + Math.sin((i / (st.length - 1)) * Math.PI * 1.3) * 26 }; };
  let k = 0;
  return (
    <svg ref={ref} className={`pilot-line${on ? " on" : ""}`} viewBox={`0 0 ${W} 360`} role="img" aria-label="The six pilot stations on the East Nile Monorail">
      <path d={st.map((_, i) => { const p = pos(i); return `${i ? "L" : "M"}${p.x} ${p.y}`; }).join(" ")} className="pl-track" />
      <path d={`M${pos(st.length - 1).x} ${pos(st.length - 1).y} L${W - 20} ${pos(st.length - 1).y}`} className="pl-more" />
      <text x={x1 + 64} y={pos(st.length - 1).y + 36} textAnchor="start" className="pl-more-t">{more} →</text>
      {st.map((s, i) => {
        const p = pos(i), n = bikes[s.id];
        if (!n) return <circle key={s.id} cx={p.x} cy={p.y} r="8" className="pl-dot" />;
        const up = k++ % 2 === 0, d = (k - 1) * 0.12;
        const ty = up ? p.y - 64 : p.y + 64;
        return (
          <g key={s.id} className="pl-pilot" style={{ animationDelay: `${d}s` }}>
            <circle cx={p.x} cy={p.y} r="22" className="pl-ring" />
            <circle cx={p.x} cy={p.y} r="13" className="pl-gold" />
            <g transform={`translate(${p.x} ${ty})`}>
              <rect x="-38" y="-20" width="76" height="40" rx="20" className="pl-bub" />
              <g transform="translate(-14 1) scale(.82)" className="pl-bike"><circle cx="-7" cy="3" r="5" /><circle cx="7" cy="3" r="5" /><path d="M-7 3 -2 -5h7l2 8M-2 -5 2 3h-9" /></g>
              <text x="14" y="7" textAnchor="middle" className="pl-n">{n}</text>
            </g>
            <text x={p.x} y={up ? p.y + 46 : p.y - 36} textAnchor="middle" className="pl-name">{lang === "ar" ? s.ar : s.name}</text>
          </g>
        );
      })}
    </svg>
  );
}
