import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Clock, ShieldCheck, Wallet } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID, fareEgp, fareKm } from '../lib/data';
import { fmtEgp, fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { POLICY } from '../sim/types';
import { BackButton, Btn, Sheet } from '../components/ui';

const PICKUP_MIN = 10;

export function Quote() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const toast = useUI((st) => st.showToast);
  const setScene = useMapScene((st) => st.setScene);
  const [details, setDetails] = useState(false);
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
  const rideMin = Math.round((route.lengthM / 1000 / POLICY.bike_kmh) * 60);
  const holdMin = Math.round(Math.min(POLICY.max_reservation_hold_seconds, PICKUP_MIN * 60 + POLICY.pickup_grace_seconds) / 60);

  const reserve = async () => {
    const r = await api.reserve({ from: CBD_ID, to: GIU_ID, routeId, pickupInMin: PICKUP_MIN });
    if (r.ok) {
      haptic([10, 40, 20]);
      nav('/reservation');
    } else toast(t(r.error, r.vars), 'err');
  };

  const tile = 'flex flex-col items-center justify-center rounded-[18px] bg-cloud px-2 py-4 text-center';

  return (
    <>
      <div className="rh-back absolute start-4 top-4 z-20">
        <BackButton to="/routes" />
      </div>
      <Sheet maxH="70%">
        <div data-testid="quote" data-coach="quote-card">
          <h1 className="text-[24px] font-extrabold tracking-tight text-navy">{t('quote.title')}</h1>

          <div className="mt-4 flex items-center gap-4 rounded-[18px] bg-white p-4 ring-1 ring-line">
            <div className="flex flex-col items-center gap-1" aria-hidden="true">
              <span className="h-3 w-3 rounded-full border-[3px] border-sky" />
              <span className="h-7 w-0.5 rounded bg-line" />
              <span className="h-3 w-3 rounded-full bg-teal" />
            </div>
            <div className="min-w-0 flex-1 text-[16px] font-bold text-navy">
              <div className="truncate">{pointName(lang, api.data.pointById[CBD_ID])}</div>
              <div className="mt-4 truncate">{pointName(lang, api.data.pointById[GIU_ID])}</div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <div className={tile}>
              <Clock className="h-5 w-5 text-teal-d" />
              <span className="tnum mt-1.5 text-[22px] font-extrabold text-navy">{fmtNum(lang, rideMin)}</span>
              <span className="text-[12px] font-semibold text-muted">{t('common.min')}</span>
            </div>
            <div className={tile}>
              <Wallet className="h-5 w-5 text-teal-d" />
              <span className="tnum mt-1.5 text-[22px] font-extrabold text-navy" data-testid="quote-fare">
                {fmtNum(lang, fare, 2)}
              </span>
              <span className="text-[12px] font-semibold text-muted">{t('common.egp')}</span>
            </div>
            <div className={`${tile} !bg-navy text-white`}>
              <ShieldCheck className="h-5 w-5 text-teal" />
              <span className="mt-1.5 text-[17px] font-extrabold">{t('quote.heldVal')}</span>
              <span className="text-[12px] font-semibold text-white/65">{t('quote.held')}</span>
            </div>
          </div>

          <button onClick={() => setDetails((v) => !v)} className="press mt-3 flex min-h-[44px] w-full items-center justify-between rounded-[14px] px-1 text-[14px] font-semibold text-navy" aria-expanded={details}>
            {t('quote.details')}
            <ChevronDown className={`h-4 w-4 transition-transform ${details ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence initial={false}>
            {details && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <ul className="tnum rounded-[14px] bg-cloud px-4 py-3 text-[14px]">
                  <li className="flex justify-between py-1">
                    <span className="text-navy">{t('quote.firstKm')}</span>
                    <span className="font-semibold text-navy">{fmtEgp(lang, b.fare.first_km_egp)}</span>
                  </li>
                  <li className="flex justify-between py-1">
                    <span className="text-navy">{t('quote.perKm', { km: fmtNum(lang, Math.max(0, km - 1), 1), rate: fmtNum(lang, b.fare.per_km_after_egp, 1) })}</span>
                    <span className="font-semibold text-navy">{fmtEgp(lang, fare - b.fare.first_km_egp)}</span>
                  </li>
                  <li className="mt-1 flex justify-between border-t border-line pt-2">
                    <span className="font-bold text-navy">{t('quote.total')}</span>
                    <span className="font-extrabold text-navy">{fmtEgp(lang, fare)}</span>
                  </li>
                </ul>
                <p className="mt-2 px-1 text-[12.5px] text-muted">{t('quote.holdFor', { n: fmtNum(lang, holdMin) })}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="sticky bottom-0 -mx-6 mt-3 bg-gradient-to-t from-white via-white to-white/0 px-6 pb-1 pt-3">
            <Btn full onClick={reserve} testid="reserve" disabled={s.conditions.heat} className="!min-h-[56px] !text-[16px]">
              {t('quote.reserve')}
            </Btn>
          </div>
        </div>
      </Sheet>
    </>
  );
}
