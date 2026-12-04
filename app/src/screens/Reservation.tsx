import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { QrCode, Bike, ShieldCheck, FastForward } from 'lucide-react';
import { api } from '../api';
import { fmtClock, fmtTime, pointName, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useMapScene } from '../state/mapScene';
import { CBD_ID } from '../lib/data';
import { useSim } from '../state/useSim';
import { DEBUG } from '../state/modes';
import { BackButton, Btn } from '../components/ui';

export function Reservation() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim(500);
  const toast = useUI((st) => st.showToast);
  const b = s.activeBooking;
  const last = s.bookings[0];
  const setScene = useMapScene((st) => st.setScene);
  useEffect(() => setScene({ kind: 'point', id: b?.from ?? CBD_ID }), [b?.from, setScene]);

  useEffect(() => {
    if (s.activeTrip) nav('/ride', { replace: true });
  }, [s.activeTrip, nav]);

  if (!b) {
    return (
      <div className="rh-panel absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-navy p-8 text-center text-white" data-testid="reservation-none">
        <p className="text-xl font-bold">{last?.status === 'EXPIRED' ? t('res.expired') : last?.status === 'CANCELLED' ? t('res.cancelled') : t('res.none')}</p>
        <Btn onClick={() => nav('/routes')}>{t('routes.book')}</Btn>
        <Btn variant="onDark" onClick={() => nav('/')}>
          {t('nav.home')}
        </Btn>
      </div>
    );
  }

  const total = (b.expiresAt - b.confirmedAt) / 1000;
  const left = Math.max(0, (b.expiresAt - s.now) / 1000);
  const frac = left / total;
  const R = 104;
  const C = 2 * Math.PI * R;
  const from = api.data.pointById[b.from];
  const to = api.data.pointById[b.to];

  return (
    <div className="rh-panel absolute inset-0 z-10 flex flex-col bg-navy text-white" data-testid="reservation">
      <div className="flex items-center gap-3 px-5 pt-5">
        <BackButton to="/" dark />
        <h1 className="flex-1 text-[20px] font-extrabold">{t('res.title')}</h1>
      </div>
      <div className="scroll-y no-scrollbar flex flex-1 flex-col px-6 pb-6">
        <div className="relative mx-auto mt-6 grid h-[240px] w-[240px] place-items-center" data-coach="countdown" role="timer" aria-label={`${Math.floor(left / 60)} minutes left`}>
          <svg width="240" height="240" viewBox="0 0 240 240" className="absolute inset-0 -rotate-90">
            <circle cx="120" cy="120" r={R} stroke="rgba(255,255,255,.08)" strokeWidth="14" fill="none" />
            <circle cx="120" cy="120" r={R} stroke="#16B8A6" strokeWidth="14" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: 'stroke-dashoffset .5s linear' }} />
          </svg>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
            <div className="tnum text-[52px] font-extrabold leading-none tracking-tight" data-testid="countdown">
              {fmtClock(lang, left)}
            </div>
            <div className="mt-2 text-[14px] text-white/60">{t('res.expires', { t: fmtTime(lang, b.expiresAt) })}</div>
          </motion.div>
        </div>

        <div className="mt-8 flex items-center gap-4 rounded-[20px] bg-white/[.06] p-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[16px] bg-teal">
            <Bike className="h-7 w-7" />
          </span>
          <span className="text-[17px] font-bold leading-snug">{t('res.ready', { p: pointName(lang, from) })}</span>
        </div>
        <div className="mt-3 flex items-center gap-3 px-1 text-[14px] text-white/75">
          <ShieldCheck className="h-5 w-5 text-teal" /> {t('point.parkingHeld', { p: pointName(lang, to) })}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-8">
          <Btn full onClick={() => nav('/scan')} icon={<QrCode className="h-5 w-5" />} testid="go-scan" className="!min-h-[56px] !text-[16px]">
            {t('res.scanToUnlock')}
          </Btn>
          <button
            className="press min-h-[44px] rounded-[14px] text-[14px] font-semibold text-white/60 hover:text-white"
            data-testid="cancel-res"
            onClick={async () => {
              const r = await api.cancelBooking(b.id);
              if (r.ok) {
                toast(t('res.cancelled'));
                nav('/');
              }
            }}
          >
            {t('res.cancel')}
          </button>
          {DEBUG && (
            <Btn variant="onDark" onClick={() => api.fastForward(5 * 60_000)} icon={<FastForward className="h-4 w-4" />}>
              {t('res.ff')}
            </Btn>
          )}
        </div>
      </div>
    </div>
  );
}
