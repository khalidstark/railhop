import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Timer, ShieldCheck, Wallet, CalendarClock, Route as RouteIcon } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID, fareEgp, fareKm } from '../lib/data';
import { fmtDist, fmtEgp, fmtNum, fmtTime, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { POLICY } from '../sim/types';
import { BackButton, Btn, DataTag, Sheet } from '../components/ui';

export function Quote() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const toast = useUI((st) => st.showToast);
  const setScene = useMapScene((st) => st.setScene);
  const [pick, setPick] = useState(10);
  useEffect(() => setScene({ kind: 'routes', selected: 'bike' }), [setScene]);
  useEffect(() => {
    if (s.activeBooking) nav('/reservation', { replace: true });
    else if (s.activeTrip) nav('/ride', { replace: true });
  }, [s.activeBooking, s.activeTrip, nav]);

  const b = api.data.business;
  const routeId = s.conditions.closure ? 'CBD-GIU-bike-detour' : 'CBD-GIU-bike';
  const route = api.data.routes[routeId];
  const km = fareKm(route.lengthM);
  const fare = fareEgp(b, route.lengthM);
  const holdS = Math.min(POLICY.max_reservation_hold_seconds, pick * 60 + POLICY.pickup_grace_seconds);
  const expires = s.now + holdS * 1000;
  const from = s.points[CBD_ID];
  const to = s.points[GIU_ID];

  const reserve = async () => {
    const r = await api.reserve({ from: CBD_ID, to: GIU_ID, routeId, pickupInMin: pick });
    if (r.ok) {
      haptic([10, 40, 20]);
      nav('/reservation');
    } else toast(t(r.error, r.vars), 'err');
  };

  return (
    <>
      <div className="rh-back absolute start-3 top-3 z-20">
        <BackButton to="/routes" />
      </div>
      <Sheet maxH="78%">
        <div data-testid="quote" data-coach="quote-card">
          <h1 className="text-[20px] font-extrabold tracking-tight text-navy">{t('quote.title')}</h1>

          <div className="mt-3 rounded-2xl bg-cloud p-3">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center gap-0.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-sky" />
                <span className="h-5 w-px bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-teal" />
              </div>
              <div className="min-w-0 flex-1 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-navy">{pointName(lang, api.data.pointById[CBD_ID])}</span>
                  <span className="tnum shrink-0 text-[12px] text-muted">{t('home.bikesAt', { n: fmtNum(lang, from.available) })}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-navy">{pointName(lang, api.data.pointById[GIU_ID])}</span>
                  <DataTag kind="SIMULATED" />
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-[12.5px] text-muted">
              <RouteIcon className="h-3.5 w-3.5" /> {t('quote.route')}: <span className="tnum font-semibold text-navy">{fmtDist(lang, route.lengthM)}</span>
              <DataTag kind="DERIVED" note="OSM street graph" />
              {s.conditions.closure && <span className="rounded bg-amber/25 px-1.5 text-[10.5px] font-bold text-[#8a5300]">{t('routes.rerouted')}</span>}
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('quote.pickupIn')}</div>
            <div className="grid grid-cols-4 gap-2" role="radiogroup">
              {[5, 10, 15, 25].map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={pick === m}
                  onClick={() => {
                    haptic(6);
                    setPick(m);
                  }}
                  className={`press tnum min-h-[44px] rounded-xl text-[14px] font-bold ring-1 ${pick === m ? 'bg-navy text-white ring-navy' : 'bg-white text-navy ring-line'}`}
                >
                  {t('quote.min', { n: fmtNum(lang, m) })}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-start gap-2 text-[13px]">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-teal-d" />
              <div>
                <div className="font-bold text-navy">{t('quote.holdUntil', { t: fmtTime(lang, expires) })}</div>
                <div className="text-[12px] text-muted">{t('quote.holdRule')}</div>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-cloud p-3">
              <Timer className="h-4.5 w-4.5 text-teal-d" />
              <div className="mt-1 text-[11.5px] font-semibold text-muted">{t('quote.maxRide')}</div>
              <div className="text-[16px] font-extrabold text-navy">{t('quote.minutes30')}</div>
            </div>
            <div className="rounded-2xl bg-navy p-3 text-white">
              <ShieldCheck className="h-4.5 w-4.5 text-teal" />
              <div className="mt-1 text-[11.5px] font-semibold text-white/70">{t('quote.parking')}</div>
              <div className="tnum text-[12.5px] font-semibold">{t('quote.parkingSub', { n: fmtNum(lang, to.freeDocks) })}</div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl ring-1 ring-line">
            <div className="flex items-center gap-1.5 px-3 pt-3 text-[12px] font-bold uppercase tracking-wider text-muted">
              {t('quote.fare')} <DataTag kind="ASSUMPTION" note={`Business case fare (${b.fare.label}): ${b.fare.first_km_egp} EGP first km + ${b.fare.per_km_after_egp} EGP per km after`} />
            </div>
            <ul className="tnum px-3 py-2 text-[13.5px]">
              <li className="flex justify-between py-0.5">
                <span className="text-navy">{t('quote.firstKm')}</span>
                <span className="font-semibold text-navy">{fmtEgp(lang, b.fare.first_km_egp)}</span>
              </li>
              <li className="flex justify-between py-0.5">
                <span className="text-navy">{t('quote.perKm', { km: fmtNum(lang, Math.max(0, km - 1), 1), rate: fmtNum(lang, b.fare.per_km_after_egp, 1) })}</span>
                <span className="font-semibold text-navy">{fmtEgp(lang, fare - b.fare.first_km_egp)}</span>
              </li>
            </ul>
            <div className="flex items-center justify-between rounded-b-2xl bg-cloud px-3 py-2.5">
              <span className="text-[14px] font-bold text-navy">{t('quote.total')}</span>
              <span className="tnum text-[20px] font-extrabold text-navy" data-testid="quote-fare">
                {fmtEgp(lang, fare)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1.5 text-[13px]">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-muted" />
              <span className="flex-1 text-navy">
                {t('quote.pay')} {t('quote.wallet')}
              </span>
              <span className="tnum font-semibold text-navy">{fmtEgp(lang, s.wallet.balanceEgp)}</span>
              <DataTag kind="SIMULATED" />
            </div>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted" />
              <span className="flex-1 text-navy">{t('quote.weekly')}</span>
              <span className="tnum font-semibold text-navy">{t('quote.weeklyVal', { used: fmtNum(lang, Math.round(s.weeklyHoldUsedS / 60)) })}</span>
            </div>
          </div>
          <p className="mt-2 text-[11.5px] text-muted">{t('quote.terms')}</p>

          <div className="sticky bottom-0 -mx-5 mt-3 bg-gradient-to-t from-white via-white to-white/0 px-5 pb-1 pt-3">
            <Btn full onClick={reserve} testid="reserve" disabled={s.conditions.heat}>
              {t('quote.reserve')} · <span className="tnum">{fmtEgp(lang, fare)}</span>
            </Btn>
          </div>
        </div>
      </Sheet>
    </>
  );
}
