import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Lock, ShieldCheck, Gauge, Loader2 } from 'lucide-react';
import { api } from '../api';
import { fareEgp } from '../lib/data';
import { fmtClock, fmtDist, fmtNum, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { POLICY } from '../sim/types';
import { Btn, DataTag } from '../components/ui';

export function Ride() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim(200);
  const toast = useUI((st) => st.showToast);
  const setScene = useMapScene((st) => st.setScene);
  const [returning, setReturning] = useState(false);
  const [rate, setRate] = useState(api.rate());
  const trip = s.activeTrip;

  useEffect(() => {
    if (api.rate() === 1) {
      api.setRate(10);
      setRate(10);
    }
  }, []);

  const route = trip ? api.data.routes[trip.routeId] : null;
  const elapsedS = trip ? Math.max(0, (s.now - trip.startedAt) / 1000) : 0;
  const total = route?.lengthM ?? 0;
  const dist = Math.min(total, (elapsedS * POLICY.bike_kmh) / 3.6);
  const arrived = trip && dist >= total - 1;

  useEffect(() => {
    if (trip) setScene({ kind: 'ride', tripId: trip.id, progressM: dist });
  }, [trip, dist, setScene]);

  useEffect(() => {
    if (arrived) haptic([15, 40, 15]);
  }, [arrived]);

  if (!trip || !route) {
    return (
      <div className="rh-col rh-col-bottom absolute inset-x-3 bottom-6 z-20 rounded-3xl bg-white p-5 text-center shadow-float" data-testid="ride-none">
        <p className="font-bold text-navy">{t('ride.none')}</p>
        <Btn className="mt-3" onClick={() => nav('/')}>
          {t('nav.home')}
        </Btn>
      </div>
    );
  }

  const fareNow = fareEgp(api.data.business, Math.max(dist, 1));
  const overLimit = elapsedS / 60 > POLICY.max_ride_minutes;

  const doReturn = async () => {
    setReturning(true);
    await new Promise((r) => setTimeout(r, 1500)); // SIMULATED lock verification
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
      <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rh-col rh-col-top absolute inset-x-3 top-3 z-20 rounded-3xl bg-navy p-4 text-white shadow-float" data-testid="ride" data-coach="ride-stats">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] font-bold">
            <span className="relative inline-block h-2.5 w-2.5 rounded-full bg-teal text-teal pulse-ring" />
            {t('ride.title')} · <span dir="ltr">{trip.bikeId}</span>
          </span>
          <DataTag kind="SIMULATED" dark note="Position moves along the real route at 15 km/h on the demo clock" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div>
            <div className="text-[11px] text-white/60">{t('ride.time')}</div>
            <div className={`tnum text-[24px] font-extrabold ${overLimit ? 'text-amber' : ''}`} data-testid="ride-timer">
              {fmtClock(lang, elapsedS)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/60">{t('ride.distance')}</div>
            <div className="tnum text-[24px] font-extrabold">{fmtDist(lang, dist)}</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[11px] text-white/60">{t('ride.fare')}</div>
            <div className="tnum text-[24px] font-extrabold text-teal" data-testid="ride-fare">
              {fmtNum(lang, fareNow, 2)}
            </div>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round((dist / total) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-teal transition-[width] duration-200" style={{ width: `${(dist / total) * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11.5px] text-white/60">
          <span>{arrived ? t('ride.arrived') : t('ride.toGo', { m: fmtDist(lang, total - dist) })}</span>
          <span>{t('ride.limit')}</span>
        </div>
      </motion.div>

      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rh-col rh-col-bottom absolute inset-x-3 bottom-4 z-20 rounded-3xl bg-white p-4 shadow-float ring-1 ring-line">
        {!arrived ? (
          <>
            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-muted">
              <Gauge className="h-4 w-4" /> {t('ride.speed')}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
              {[1, 10, 30].map((r) => (
                <button
                  key={r}
                  role="radio"
                  aria-checked={rate === r}
                  onClick={() => {
                    api.setRate(r);
                    setRate(r);
                  }}
                  className={`press tnum min-h-[44px] rounded-xl text-[14px] font-bold ring-1 ${rate === r ? 'bg-navy text-white ring-navy' : 'bg-white text-navy ring-line'}`}
                  data-testid={`speed-${r}`}
                >
                  {fmtNum(lang, r)}×
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal-d" /> {t('ride.parkingHeld')}
            </div>
            <p className="mt-1 text-[12px] text-muted">{t('ride.safety')}</p>
          </>
        ) : (
          <>
            <p className="text-[15px] font-bold text-navy">{t('ride.arrived')}</p>
            <div className="mt-3">
              {returning ? (
                <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-cloud text-[14px] font-semibold text-navy" data-testid="returning">
                  <Loader2 className="h-5 w-5 animate-spin text-teal" /> {t('ride.returning')}
                </div>
              ) : (
                <Btn full onClick={doReturn} icon={<Lock className="h-5 w-5" />} testid="return-bike">
                  {t('ride.return')}
                </Btn>
              )}
            </div>
          </>
        )}
      </motion.div>
    </>
  );
}
