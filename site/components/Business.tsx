"use client";
import launch from "@/generated/pitch_scenario.json";
import { useLang } from "./Lang";

export default function Business() {
  const ar = useLang().lang === "ar";
  const p = launch.pilot_2026;
  const number = (n: number) => n.toLocaleString(ar ? "ar-EG" : "en-GB");
  const metrics = [
    [p.hubs, ar ? "محطات رئيسية" : "Station hubs"],
    [p.spots, ar ? "نقاط ركن" : "Parking spots"],
    [p.bikes, ar ? "عجلة" : "Pedal bikes"],
    [p.capex_cum, ar ? "جنيه تكلفة الإطلاق" : "EGP launch investment"],
  ] as const;
  return <section className="business light" id="business"><div className="bz bz-1">
    <h2 className="sec-h">{ar ? "خطة الإطلاق" : "Launch plan"}</h2>
    <dl className="bz-stats">{metrics.map(([v,label]) => <div key={label}><dd>{number(v)}</dd><dt>{label}</dt></div>)}</dl>
    <h3>{ar ? "صافي شهري متوقع" : "Projected monthly net"} · {number(p.net_month)} EGP</h3>
    <p className="sec-p">{ar ? "يفترض النموذج إقبال ٦٪ و١٠٠ اشتراك جامعي بسعر ٣٠٠ جنيه شهريًا. العقود لم توقّع بعد. الاشتراكات تساهم بـ٢٩٬١٠٠ جنيه شهريًا بعد الرسوم." : "The model assumes 6% take-up and 100 unsigned student passes at EGP 300 per month. Passes contribute EGP 29,100 per month after fees."}</p>
    <p>{ar ? "في اختبار منفصل بحد ٣٠ دقيقة، يختار النموذج ١١٠ عجلات ويقدّر الصافي بـ١٦٬٠٥٢ جنيه شهريًا. عند إعادة الحساب بدون اشتراكات مع قواعد السيناريو الأصلي، يختار ١٠٧ عجلات وصافي ١٠٬٩٦٦ جنيه." : "A separate 30-minute ride-limit sensitivity selects 110 bikes and projects EGP 16,052 monthly net. Re-optimising the original scenario without passes selects 107 bikes and projects EGP 10,966."}</p>
    <h3>{ar ? "سيناريو التوسع" : "Growth scenario"}</h3>
    <table><thead><tr>{(ar ? ["السنة","المحطات","العجل","الصافي الشهري بالجنيه"] : ["Year","Stations","Bikes","Monthly net (EGP)"]).map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{launch.timeline.map(row=><tr key={row.year}>{[row.year,row.n_stations,row.bikes,row.net_month].map((v,i)=><td key={i}>{i ? number(v) : v}</td>)}</tr>)}</tbody></table>
    <p>{ar ? "تجربة مقترحة قبل الإطلاق: ٧٢ عجلة في ١٢ نقطة لقياس الرحلات والأجرة وتوافر أماكن الركن." : "Proposed proof pilot: 72 bikes at 12 points to measure trips per bike, fares and parking availability before launch."}</p>
    <a className="btn btn-primary" href="/map/">{ar ? "خريطة الإطلاق" : "Explore launch sites"}</a>
  </div></section>;
}
