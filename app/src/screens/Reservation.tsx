import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { QrCode, FastForward, Footprints, Bike, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { fmtClock, fmtNum, fmtTime, pointName, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { BackButton, Btn, DataTag } from '../components/ui';

export function Reservation() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim(500);
  const toast = useUI((st) => st.showToast);
  const b = s.activeBooking;
  const last = s.bookings[0];

  useEffect(() => {
    if (s.activeTrip) nav('/ride', { replace: true });
  }, [s.activeTrip, nav]);

  if (!b) {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-navy p-8 text-center text-white" data-testid="reservation-none">
        <p className="text-lg font-bold">{last?.status === 'EXPIRED' ? t('res.expired') : last?.status === 'CANCELLED' ? t('res.cancelled') : t('res.none')}</p>
        <Btn onClick={() => nav('/routes')}>{t('routes.book')}</Btn>
        <Btn variant="ghost" className="text-white" onClick={() => nav('/')}>
          {t('nav.home')}
        </Btn>
      </div>
    );
  }

  const total = (b.expiresAt - b.confirmedAt) / 1000;
  const left = Math.max(0, (b.expiresAt - s.now) / 1000);
  const frac = left / total;
  const R = 92;
  const C = 2 * Math.PI * R;
  const from = api.data.pointById[b.from];
  const to = api.data.pointById[b.to];
  const urgent = left < 300;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-10 flex flex-col bg-navy text-white" data-testid="reservation">
      <div className="flex items-center gap-3 px-4 pt-4">
        <BackButton to="/" dark />
        <h1 className="flex-1 text-[19px] font-extrabold">{t('res.title')}</h1>
        <DataTag kind="SIMULATED" dark />
      </div>
      <div className="scroll-y no-scrollbar flex-1 px-5 pb-6">
        <div className="relative mx-auto mt-4 grid h-[220px] w-[220px] place-items-center" data-coach="countdown" role="timer" aria-label={`${Math.floor(left / 60)} minutes ${Math.floor(left % 60)} seconds left`}>
          <svg width="220" height="220" viewBox="0 0 220 220" className="absolute inset-0 -rotate-90">
            <circle cx="110" cy="110" r={R} stroke="rgba(255,255,255,.1)" strokeWidth="12" fill="none" />
            <circle cx="110" cy="110" r={R} stroke={urgent ? '#F3AC4D' : '#16B8A6'} strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: 'stroke-dashoffset .5s linear' }} />
          </svg>
          <div className="text-center">
            <div className="tnum text-[44px] font-extrabold leading-none tracking-tight" data-testid="countdown">
              {fmtClock(lang, left)}
            </div>
            <div className="mt-1 text-[13px] text-white/65">{t('res.left')}</div>
          </div>
        </div>
        <div className="mt-3 flex justify-center gap-3 text-[12.5px]">
          <span className="rounded-full bg-white/10 px-3 py-1.5 font-semibold">{t('res.expires', { t: fmtTime(lang, b.expiresAt) })}</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5 font-semibold text-white/80">{t('res.target', { t: fmtTime(lang, b.pickupTargetAt) })}</span>
        </div>

        <div className="mt-5 rounded-3xl bg-white/[.06] p-4 ring-1 ring-white/10">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal">
              <Bike className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-white/60">{t('res.bike')}</div>
              <div className="text-[18px] font-extrabold" dir="ltr" data-testid="bike-id">
                {b.bikeId}
              </div>
              <div className="truncate text-[12.5px] text-white/70">{t('res.at', { p: pointName(lang, from) })}</div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3 text-[13px] text-white/80">
            <Footprints className="h-4 w-4 text-teal" /> {t('res.directions', { m: fmtNum(lang, Math.round(from.snapM ?? 0)) })}
          </div>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-white/80">
            <ShieldCheck className="h-4 w-4 text-teal" /> {t('quote.parking')} · <span className="truncate">{pointName(lang, to)}</span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <Btn full onClick={() => nav('/scan')} icon={<QrCode className="h-5 w-5" />} testid="go-scan">
            {t('res.scan')}
          </Btn>
          <div className="flex gap-2">
            <Btn variant="ghost" className="flex-1 text-white ring-1 ring-white/15 hover:bg-white/10" onClick={() => api.fastForward(5 * 60_000)} icon={<FastForward className="h-4 w-4" />}>
              {t('res.ff')}
            </Btn>
            <Btn
              variant="ghost"
              className="flex-1 text-[#ff9a9a] ring-1 ring-white/15 hover:bg-white/10"
              testid="cancel-res"
              onClick={async () => {
                const r = await api.cancelBooking(b.id);
                if (r.ok) {
                  toast(t('res.cancelled'));
                  nav('/');
                }
              }}
            >
              {t('res.cancel')}
            </Btn>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
