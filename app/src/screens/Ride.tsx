import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '../api';
import { fareEgp } from '../lib/data';
import { fmtClock, fmtDist, fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { DEBUG } from '../state/modes';
import { POLICY } from '../sim/types';
import { Btn } from '../components/ui';

/** Demo clock speed during a ride (so a 12-minute ride plays in well under a minute). */
const RIDE_RATE = 20;

export function Ride() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim(200);
  const toast = useUI((st) => st.showToast);
  const setScene = useMapScene((st) => st.setScene);
  const [returning, setReturning] = useState(false);
  const [rate, setRate] = useState(api.rate());
  const [showSpeed, setShowSpeed] = useState(DEBUG);
  const press = useRef<number | null>(null);
  const trip = s.activeTrip;

  useEffect(() => {
    if (api.rate() === 1) {
      api.setRate(RIDE_RATE);
      setRate(RIDE_RATE);
    }
  }, []);

  const route = trip ? api.data.routes[trip.routeId] : null;
  const elapsedS = trip ? Math.max(0, (s.now - trip.startedAt) / 1000) : 0;
  const total = route?.lengthM ?? 0;
  const dist = Math.min(total, (elapsedS * POLICY.bike_kmh) / 3.6);
  const arrived = !!trip && dist >= total - 1;
  const tripId = trip?.id;

  useEffect(() => {
    if (tripId) setScene({ kind: 'ride', tripId, progressM: 0 });
  }, [tripId, setScene]);

  useEffect(() => {
    if (arrived) haptic([15, 40, 15]);
  }, [arrived]);

  if (!trip || !route) {
    return (
      <div className="rh-col rh-col-bottom absolute inset-x-4 bottom-6 z-20 rounded-[20px] bg-white p-6 text-center shadow-float" data-testid="ride-none">
        <p className="text-[17px] font-bold text-navy">{t('ride.none')}</p>
        <Btn className="mt-4" onClick={() => nav('/')}>
          {t('nav.home')}
        </Btn>
      </div>
    );
  }

  const fareNow = fareEgp(api.data.business, Math.max(dist, 1), route?.kind === "launch");
  const giu = api.data.pointById[trip.to];

  const doReturn = async () => {
    setReturning(true);
    await new Promise((r) => setTimeout(r, 1400)); // lock confirmation (simulated)
    const r = await api.endRide(trip.id, trip.to);
    api.setRate(1);
    if (r.ok) {
      haptic([20, 50, 30]);
      nav(`/receipt/${trip.id}`);
    } else {
      setReturning(false);
      toast(t(r.error), 'err');
    }
  };

  return (
    <>
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="rh-col rh-col-top absolute inset-x-4 top-4 z-20 rounded-[22px] bg-navy/95 p-5 text-white shadow-float backdrop-blur"
        data-testid="ride"
        data-coach="ride-stats"
        onPointerDown={() => {
          press.current = window.setTimeout(() => setShowSpeed(true), 700);
        }}
        onPointerUp={() => press.current && clearTimeout(press.current)}
        onPointerLeave={() => press.current && clearTimeout(press.current)}
      >
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white/70">
          <span className="relative inline-block h-2.5 w-2.5 rounded-full bg-teal text-teal pulse-ring" />
          {t('ride.title')}
        </div>
        <div className="mt-2 flex items-end justify-between gap-4">
          <div className="tnum text-[48px] font-extrabold leading-none tracking-tight" data-testid="ride-timer">
            {fmtClock(lang, elapsedS)}
          </div>
          <div className="text-end">
            <div className="tnum text-[30px] font-extrabold leading-none text-teal" data-testid="ride-fare">
              {fmtNum(lang, fareNow, 2)}
            </div>
            <div className="mt-1 text-[12px] font-semibold text-white/55">{t('common.egp')}</div>
          </div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round((dist / total) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-teal transition-[width] duration-200 ease-linear" style={{ width: `${(dist / total) * 100}%` }} />
        </div>
        <div className="mt-2 text-[13px] font-medium text-white/60">{arrived ? t('ride.arrived') : t('ride.toGoShort', { m: fmtDist(lang, total - dist) })}</div>
      </motion.div>

      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rh-col rh-col-bottom absolute inset-x-4 bottom-5 z-20 rounded-[22px] bg-white p-5 shadow-float">
        <AnimatePresence mode="wait" initial={false}>
          {!arrived ? (
            <motion.div key="riding" exit={{ opacity: 0 }} className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-teal/12">
                <ShieldCheck className="h-5 w-5 text-teal-d" />
              </span>
              <span className="text-[15px] font-semibold text-navy">{t('point.parkingHeld', { p: pointName(lang, giu) })}</span>
            </motion.div>
          ) : (
            <motion.div key="arrived" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <p className="text-[18px] font-extrabold text-navy">{t('ride.arrived')}</p>
              <div className="mt-4">
                {returning ? (
                  <div className="flex min-h-[56px] items-center justify-center gap-2 rounded-[16px] bg-cloud text-[15px] font-semibold text-navy" data-testid="returning">
                    <Loader2 className="h-5 w-5 animate-spin text-teal" /> {t('ride.returning')}
                  </div>
                ) : (
                  <Btn full onClick={doReturn} icon={<Lock className="h-5 w-5" />} testid="return-bike" className="!min-h-[56px] !text-[16px]">
                    {t('ride.return')}
                  </Btn>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {showSpeed && !arrived && (
          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-4" role="radiogroup" aria-label={t('ride.speed')}>
            {[1, 10, 20, 30].map((r) => (
              <button
                key={r}
                role="radio"
                aria-checked={rate === r}
                onClick={() => {
                  api.setRate(r);
                  setRate(r);
                }}
                className={`press tnum min-h-[40px] rounded-[12px] text-[13px] font-bold ${rate === r ? 'bg-navy text-white' : 'bg-cloud text-navy'}`}
                data-testid={`speed-${r}`}
              >
                {fmtNum(lang, r)}×
              </button>
            ))}
          </div>
        )}
      </motion.div>
    </>
  );
}
