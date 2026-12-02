"use client";

// Chapter 7: the business model. Every figure is read from the business case file and shown
// with that file's label.

import { useState } from "react";
import { useLang } from "./Lang";
import { Label } from "./Label";
import { IBike, IChart, ICoin, IPeople, IShield, IStation, IRoute } from "./Icons";
import { BC, fill, fmt } from "@/lib/content";

type Scen = "Low" | "Base" | "High";
const SCEN: Scen[] = ["Low", "Base", "High"];

function Count({ v, dec = 0, sign = false }: { v: number; dec?: number; sign?: boolean }) {
  const txt = (sign ? (v < 0 ? "−" : v > 0 ? "+" : "") : v < 0 ? "−" : "") + fmt(Math.abs(v), dec);
  return <span data-count={v} data-dec={dec} data-sign={sign ? "1" : "0"}>{txt}</span>;
}

export default function Business() {
  const { t, lang } = useLang();
  const b = t.biz;
  const F = BC.fare, U = BC.unit_economics, D = BC.demand, M = BC.financials_monthly_egp, Uni = BC.university;
  const [km, setKm] = useState(2);
  const fare = F.first_km_egp + F.per_km_after_egp * Math.max(0, km - 1);
  const base = D.scenarios.find((s) => s.name === "Base")!;
  const rides = [
    { k: b.ridesBE, v: U.bike.breakeven_rides_day, c: "amber", l: U.label },
    { k: b.ridesBase, v: base.trips_per_vehicle_day, c: "teal", l: D.label },
    { k: b.ridesNacto, v: D.nacto_benchmark.station_bike, c: "sky", l: `SOURCED · ${D.nacto_benchmark.source}` },
  ];
  const maxR = Math.max(...rides.map((r) => r.v));
  const plMax = Math.max(...SCEN.flatMap((s) => [Math.abs(M.full_network[s]), Math.abs(M.bikes_only[s])]));

  return (
    <section className="business light" id="business">
      <header className="sec-head" data-reveal>
        <p className="kicker">{b.kicker}</p>
        <h2 className="sec-h">{b.h}</h2>
        <p className="sec-p">{b.p}</p>
      </header>

      <div className="biz-grid" data-reveal="stagger">
        {/* Fare */}
        <article className="card c-fare">
          <header><h3><i className="kic"><ICoin size={18} /></i>{b.fare}</h3><Label text={F.label} /></header>
          <p className="formula">{fill(b.fareF, { first: F.first_km_egp, per: F.per_km_after_egp })}</p>
          <div className="fare-out"><span>{fill(b.fareEx, { km: fmt(km, km % 1 ? 1 : 0) })}</span><b>{fmt(fare, 1)}</b><small>{b.egp}</small></div>
          <input type="range" min={1} max={6} step={0.5} value={km} onChange={(e) => setKm(+e.target.value)} aria-label={b.km} />
          <div className="range-ticks"><span>1 {b.km}</span><span>6 {b.km}</span></div>
          <p className="muted small">{fill(b.fareRef, { ref: F.reference_study_avg_egp })}</p>
        </article>

        {/* One bike */}
        <article className="card c-bike">
          <header><h3><i className="kic"><IBike size={18} /></i>{b.bike}</h3><Label text={U.label} /></header>
          <div className="big2">
            <div><b><Count v={U.bike.monthly_cost_egp} /></b><span>{b.egp} · {b.bikeCost}</span></div>
            <div><b className="amber"><Count v={U.bike.breakeven_rides_day} dec={1} /></b><span>{b.bikeBE}</span></div>
          </div>
          <p className="muted small" lang="en">{U.assumptions}</p>
        </article>

        {/* Rides per bike */}
        <article className="card c-rides">
          <header><h3><i className="kic"><IChart size={18} /></i>{b.ridesT}</h3></header>
          <ul className="hbars">
            {rides.map((r) => (
              <li key={r.k}>
                <div className="hb-top"><span>{r.k}</span><b>{fmt(r.v, 1)}</b></div>
                <div className="hb-track"><i className={r.c} data-bar style={{ width: `${(r.v / maxR) * 100}%` }} /></div>
                <Label text={r.l} />
              </li>
            ))}
          </ul>
        </article>

        {/* Scenario P&L */}
        <article className="card c-pl">
          <header><h3><i className="kic"><IChart size={18} /></i>{b.pl}</h3><Label text={M.label} /></header>
          <div className="pl-legend"><span><i className="sw-full" />{b.plFull}</span><span><i className="sw-bikes" />{b.plBikes}</span></div>
          <div className="pl">
            {SCEN.map((s) => (
              <div className="pl-row" key={s}>
                <span className="pl-s">{b.scen[s]}</span>
                {([["full_network", "full"], ["bikes_only", "bikes"]] as const).map(([k, cls]) => {
                  const v = M[k][s];
                  return (
                    <div className="pl-bar" key={k}>
                      <div className="pl-axis" />
                      <i className={`${cls} ${v < 0 ? "neg" : "pos"}`} data-bar style={{ width: `${(Math.abs(v) / plMax) * 50}%` }} />
                      <em className={v < 0 ? "neg" : "pos"}>{v < 0 ? "−" : "+"}{fmt(Math.abs(v))}</em>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="muted small">{b.perMonth}</p>
        </article>

        {/* Headlines */}
        <article className="card c-head pos">
          <header><h3><i className="kic"><IBike size={18} /></i>{b.bikesOnly}</h3><Label text={M.label} /></header>
          <p className="huge teal"><Count v={M.bikes_only.Base} sign /></p>
          <p>{b.perMonth} · {fill(b.payback, { m: M.payback.bikes_only_base_months })}</p>
        </article>
        <article className="card c-head neg">
          <header><h3><i className="kic"><IStation size={18} /></i>{b.fullNet}</h3><Label text={M.label} /></header>
          <p className="huge amber"><Count v={M.full_network.Base} sign /></p>
          <p>{b.perMonth} · {lang === "ar" ? "نقطة التعادل" : "break-even at"} {fmt(M.breakeven.network_trips_day)} {lang === "ar" ? "رحلة يوميًا" : "trips a day"} ({M.breakeven.capture_pct}% capture)</p>
        </article>

        {/* University */}
        <article className="card c-uni">
          <header><h3><i className="kic"><IPeople size={18} /></i>{b.uni}</h3><Label text={Uni.label} /></header>
          <p>{fill(b.uniP, { n: Uni.subscribers_to_close_gap, pass: Uni.pass_egp_month, rev: fmt(Uni.subscribers_revenue_egp_month), gap: fmt(Uni.gap_closed_egp_month) })}</p>
          <div className="dots" aria-label={`${Uni.subscribers_to_close_gap} ${b.students}`}>
            {Array.from({ length: Uni.subscribers_to_close_gap }, (_, i) => <i key={i} style={{ animationDelay: `${i * 6}ms` }} />)}
          </div>
          <div className="uni-sum">
            <div><b><Count v={Uni.subscribers_to_close_gap} /></b><span>{b.students}</span></div>
            <div><b>× {Uni.pass_egp_month}</b><span>{b.egp}</span></div>
            <div><b className="teal"><Count v={Uni.subscribers_revenue_egp_month} /></b><span>{b.perMonth}</span></div>
          </div>
        </article>
      </div>

      {/* Rollout */}
      <div className="rollout" data-reveal>
        <h3 className="row-h"><i className="kic"><IRoute size={18} /></i>{b.rollout}</h3>
        <ol className="phases">
          {BC.rollout.map((r) => {
            const cap = typeof r.capex_egp === "string" ? b.capexOwner : Array.isArray(r.capex_egp) ? `${fmt(r.capex_egp[0])}–${fmt(r.capex_egp[1])} EGP` : r.capex_egp === 0 ? "0 EGP" : `${fmt(r.capex_egp)} EGP`;
            return (
              <li key={r.phase}>
                <span className="ph-n">{r.phase}</span>
                <b lang="en">{r.name}</b>
                <p lang="en">{r.what}</p>
                <dl><dt>{b.capex}</dt><dd>{cap}</dd><dt>{b.gate}</dt><dd lang="en">{r.gate}</dd></dl>
              </li>
            );
          })}
        </ol>
        <p className="src"><Label text="PLAN" /> {lang === "ar" ? "دراسة جدوى الفريق" : "Team business case"}</p>
      </div>

      <div className="riskgrid" data-reveal="stagger">
        <article className="card"><h3><i className="kic"><IShield size={18} /></i>{b.risks}</h3><ul className="ticks warn">{BC.risks.map((r) => <li key={r} lang="en">{r}</li>)}</ul></article>
        <article className="card"><h3><i className="kic"><IChart size={18} /></i>{b.kpis}</h3><ul className="ticks">{BC.kpis.map((r) => <li key={r} lang="en">{r}</li>)}</ul></article>
      </div>
    </section>
  );
}
