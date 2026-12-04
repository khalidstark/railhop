"use client";

// The business story around the optimiser plan: averages → real map → optimised pilot, then
// the station demand, the ride-cap sensitivity, how the optimiser decides, and New Capital.
// Every figure comes from generated/pilot_optimisation.json, the station table or the business
// case; shares and the average fare are computed from the station table.

import { useLang } from "./Lang";
import { Label } from "./Label";
import { IBike, IChart, IMap, IPin, IPeople, IStar, IArrow } from "./Icons";
import { BC, CAP_SENSITIVITY, OPT, OPT12, OPT_STATIONS, STATION_AR, fill, fmt } from "@/lib/content";

const NEW_CAPITAL = ["S122", "S123", "S124", "S132", "S128", "S134", "S133", "S125"]; // Al-Fattah Al-Aleem to Justice City
const MODEL = "MODEL OUTPUT";

function Money({ v }: { v: number }) {
  return <span data-count={v} data-sign="1">{(v < 0 ? "−" : "+") + fmt(Math.abs(v))}</span>;
}

export default function Optimiser({ detailsOnly = false }: { detailsOnly?: boolean }) {
  const { t, lang } = useLang();
  const o = t.biz.opt;
  const R = OPT.runs, I = OPT.inputs, U = BC.university;
  const st = [...OPT.stations].sort((a, b) => b.share - a.share);
  const top7 = st.slice(0, 7).reduce((a, s) => a + s.share, 0) * 100;
  const musheer = (st.find((s) => s.station_id === "S115")?.share ?? 0) * 100;
  const avgFare = OPT.stations.reduce((a, s) => a + s.share * s.fare, 0);
  const nc = OPT.stations.filter((s) => NEW_CAPITAL.includes(s.station_id)).reduce((a, s) => a + s.share, 0) * 100;
  const C = R.Base.C_optimised_pilot, B = R.Base.B_real_map_44_points;
  const pilot = OPT_STATIONS.filter((r) => r.scenario === "Base" && r.open_in_pilot === 1).map((r) => ({ id: r.station_id, name: r.station_id === "S132" ? (lang === "ar" ? "محطة حي المال ↔ حرم الجامعة الألمانية" : "CBD Station ↔ GIU Campus") : lang === "ar" ? STATION_AR[r.station_id] ?? r.station : r.station, bikes: r.bikes_A + r.bikes_B }));
  const pilotIds = new Set(pilot.map((p) => p.id));
  const payback = Math.round(C.capex / C.net_month);
  const scen = (["Low", "Base", "High"] as const).map((k) => ({ k, v: R[k].C_optimised_pilot.net_month }));
  const sMax = Math.max(...scen.map((s) => Math.abs(s.v)));
  const capMax = Math.max(...CAP_SENSITIVITY.map((s) => s.net));
  const name = (s: { station_id: string; name: string }) => (lang === "ar" ? STATION_AR[s.station_id] ?? s.name : s.name);

  return (
    <div className="opt">
      {!detailsOnly && <ol className="opt-steps" data-reveal="stagger">
        <li className="card os">
          <span className="os-n">1</span>
          <h3>{o.s1}</h3>
          <p className="os-v"><Money v={BC.financials_monthly_egp.bikes_only.Base} /></p>
          <p className="os-u">{o.perMonth}</p>
          <p>{o.s1p}</p>
          <Label text={BC.financials_monthly_egp.label} />
        </li>
        <li className="os-arrow" aria-hidden="true"><IArrow size={22} /></li>
        <li className="card os os-neg">
          <span className="os-n">2</span>
          <h3>{o.s2}</h3>
          <p className="os-v"><Money v={B.net_month} /></p>
          <p className="os-u">{o.perMonth}</p>
          <p>{fill(o.s2p, { top7: fmt(top7), musheer: fmt(musheer, 1), fare: fmt(avgFare, 1) })}</p>
          <Label text={MODEL} />
        </li>
        <li className="os-arrow" aria-hidden="true"><IArrow size={22} /></li>
        <li className="card os os-hero">
          <span className="os-n"><IStar size={16} /></span>
          <h3>{o.s3}</h3>
          <p className="os-v"><Money v={C.net_month} /></p>
          <p className="os-u">{o.perMonth} · {fill(o.payback, { m: payback })}</p>
          <p>{fill(o.s3p, { points: C.points, stations: pilot.length, bikes: C.bikes, capex: fmt(C.capex) })}</p>
          <Label text={MODEL} />
        </li>
      </ol>}

      <div className="opt-grid" data-reveal="stagger">
        <article className="card opt-pilot">
          <header><h3><i className="kic"><IPin size={18} /></i>{o.s3}</h3><Label text={MODEL} /></header>
          <ul className="pilot-st">
            {pilot.map((p) => (
              <li key={p.id}><b>{p.name}</b><span className="bk">{Array.from({ length: p.bikes }, (_, i) => <i key={i} />)}</span><em>{p.bikes} {o.bikes}</em></li>
            ))}
          </ul>
          <dl className="pilot-sum">
            <div><dt>{o.points}</dt><dd>{C.points}</dd></div>
            <div><dt>{o.bikes}</dt><dd>{C.bikes}</dd></div>
            <div><dt>{o.capex}</dt><dd>{fmt(C.capex)}</dd></div>
          </dl>
          <h4>{o.scen}</h4>
          <div className="pl">
            {scen.map((s) => (
              <div className="pl-row" key={s.k}>
                <span className="pl-s">{t.biz.scen[s.k]}</span>
                <div className="pl-bar">
                  <div className="pl-axis" />
                  <i className={`gold ${s.v < 0 ? "neg" : "pos"}`} data-bar style={{ width: `${(Math.abs(s.v) / sMax) * 50}%` }} />
                  <em className={s.v < 0 ? "neg" : "pos"}>{s.v < 0 ? "−" : "+"}{fmt(Math.abs(s.v))}</em>
                </div>
              </div>
            ))}
          </div>
          <p className="small"><b>{lang === "ar" ? "بدون الجامعة الألمانية" : "Without GIU"}: +{fmt(OPT12.runs.Base.C_optimised_pilot.net_month)}</b> {lang === "ar" ? "شهريًا (12 نقطة، 6 محطات)" : "a month (12 points, 6 stations)"}</p>
          <p className="muted small">{OPT.runs.Base.C_optimised_pilot.solver.status}</p>
        </article>

        <article className="card opt-demand">
          <header><h3><i className="kic"><IPeople size={18} /></i>{o.demandT}</h3><Label text="DERIVED" /></header>
          <p className="small">{o.demandP}</p>
          <ul className="dem">
            {st.map((s) => (
              <li key={s.station_id} data-pilot={pilotIds.has(s.station_id)} data-nc={NEW_CAPITAL.includes(s.station_id)}>
                <span>{name(s)}</span>
                <div><i data-bar style={{ width: `${(s.share / st[0].share) * 100}%` }} /></div>
                <b>{fmt(s.share * 100, 1)}%</b>
              </li>
            ))}
          </ul>
        </article>

        <article className="card opt-sens">
          <header><h3><i className="kic"><IBike size={18} /></i>{o.sens} {lang === "ar" ? "(تجربة 12 نقطة)" : "(12-point pilot)"}</h3><Label text={MODEL} /></header>
          <p className="small">{o.sensP}</p>
          <div className="sens">
            {CAP_SENSITIVITY.map((s) => (
              <div key={s.cap} data-main={s.cap === I.cap_rides_per_bike_day}>
                <b>+{fmt(s.net)}</b>
                <i data-bar-y style={{ height: `${Math.max(6, (s.net / capMax) * 100)}%` }} />
                <span>{fmt(s.cap, s.cap % 1 ? 1 : 0)}</span>
              </div>
            ))}
          </div>
          <p className="sens-l">{o.sensL} · {t.biz.perMonth}</p>
        </article>

        <article className="card opt-how">
          <header><h3><i className="kic"><IChart size={18} /></i>{o.howT}</h3><Label text={`${I.labels.cap_rides} · ${I.labels.demand_shares}`} /></header>
          <p>{fill(o.howP, { overhead: fmt(I.overhead_month) })}</p>
          <ul className="ticks">
            {o.rules.map((r, i) => <li key={i}>{fill(r, { pmin: I.pilot_points[0], pmax: I.pilot_points[1], capex: fmt(I.pilot_capex), price: fmt(I.bike_price_egp), bmin: I.bikes_per_point[0], bmax: I.bikes_per_point[1], cap: I.cap_rides_per_bike_day })}</li>)}
          </ul>
        </article>

        <article className="card opt-nc">
          <header><h3><i className="kic"><IMap size={18} /></i>{o.ncT}</h3><Label text={U.label} /></header>
          <p>{fill(o.ncP, { nc: fmt(nc, 1), n: U.subscribers_to_close_gap, pass: U.pass_egp_month })}</p>
          <div className="dots" aria-label={`${U.subscribers_to_close_gap}`}>
            {Array.from({ length: U.subscribers_to_close_gap }, (_, i) => <i key={i} style={{ animationDelay: `${i * 6}ms` }} />)}
          </div>
          <div className="uni-sum">
            <div><b>{U.subscribers_to_close_gap}</b><span>{t.biz.students}</span></div>
            <div><b>× {U.pass_egp_month}</b><span>{t.biz.egp}</span></div>
            <div><b className="teal">{fmt(U.subscribers_revenue_egp_month)}</b><span>{t.biz.perMonth}</span></div>
          </div>
        </article>
      </div>
    </div>
  );
}
