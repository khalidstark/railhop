import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Bike, EyeOff, ShieldCheck, TrendingUp, Square, ArrowLeftRight } from 'lucide-react';
import { api } from '../api';
import { fmtDate, fmtDist, fmtEgp, fmtNum, fmtTime, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { Btn, Card, DataTag, Page } from '../components/ui';

export function Owner() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const setMode = useUI((st) => st.setMode);
  const o = s.owner;
  const b = api.data.business;
  const pct = b.owners.cash_share_of_net_ride_revenue_pct;
  const mins = o.rideStartedAt ? Math.max(0, Math.round((s.now - o.rideStartedAt) / 60_000)) : 0;
  const bike = s.bikes.find((x) => x.id === o.bikeId);

  return (
    <Page
      title={t('own.title')}
      testid="owner"
      action={
        <button
          onClick={() => {
            setMode('rider');
            nav('/');
          }}
          className="press flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-3 text-[12.5px] font-semibold text-navy ring-1 ring-line"
          aria-label={t('own.back')}
        >
          <ArrowLeftRight className="h-4 w-4" /> {t('prof.rider')}
        </button>
      }
    >
      <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative overflow-hidden rounded-[28px] bg-navy p-5 text-white shadow-float" data-coach="owner-status" data-testid="owner-status">
        <div className="absolute -end-12 -top-12 h-44 w-44 rounded-full bg-teal/25 blur-2xl" aria-hidden="true" />
        <div className="relative flex items-center justify-between">
          <span className="rounded-lg bg-white/10 px-2 py-1 text-[12px] font-bold" dir="ltr">
            {o.bikeId}
          </span>
          <DataTag kind="SIMULATED" dark />
        </div>
        <div className="relative mt-4 flex items-center gap-4">
          <div className="relative grid h-16 w-16 place-items-center">
            {o.onRide && <span className="pulse-ring absolute inset-0 rounded-full text-teal" />}
            <span className={`relative grid h-16 w-16 place-items-center rounded-full ${o.onRide ? 'bg-teal' : 'bg-white/15'}`}>
              <Bike className="h-8 w-8" />
            </span>
          </div>
          <div>
            <div className="text-[20px] font-extrabold leading-tight">{o.onRide ? t('own.onRide') : t('own.docked')}</div>
            {o.onRide && o.rideStartedAt && <div className="tnum mt-1 text-[13px] text-white/70">{t('own.since', { t: fmtTime(lang, o.rideStartedAt), m: fmtNum(lang, mins) })}</div>}
            {!o.onRide && bike?.at && <div className="mt-1 text-[13px] text-white/70" dir="ltr">{bike.at}</div>}
          </div>
        </div>
        <div className="relative mt-4 flex items-center gap-2 rounded-2xl bg-white/[.07] p-3 text-[13px] ring-1 ring-white/10">
          <EyeOff className="h-4.5 w-4.5 shrink-0 text-teal" />
          <span className="flex-1">{t('own.privacy')}</span>
          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold">{t('own.hidden')}</span>
        </div>
        <div className="relative mt-2 flex items-center gap-2 text-[12.5px] text-white/70">
          <ShieldCheck className="h-4 w-4 text-teal" /> {t('own.inspected')}
        </div>
        {o.onRide && (
          <Btn variant="ghost" className="relative mt-3 text-white ring-1 ring-white/15 hover:bg-white/10" onClick={() => api.endOwnerRide()} icon={<Square className="h-4 w-4" />} testid="owner-end-ride">
            {t('own.endRide')}
          </Btn>
        )}
      </motion.div>

      <Card className="mt-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-teal-d" />
          <span className="flex-1 text-[14px] font-bold text-navy">{t('own.earned')}</span>
          <DataTag kind="SIMULATED" note="Rides are simulated; the share rule comes from the business case" />
        </div>
        <motion.div key={o.earnedEgp} initial={{ scale: 1.08 }} animate={{ scale: 1 }} className="tnum mt-2 text-[34px] font-extrabold tracking-tight text-navy" data-testid="owner-earned">
          {fmtEgp(lang, o.earnedEgp)}
        </motion.div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
          {t('own.share', { pct: fmtNum(lang, pct) })} <DataTag kind="ASSUMPTION" note={`Business case owners section (${b.owners.label}): ${b.owners.terms}`} />
        </div>
        <p className="mt-1 text-[11.5px] text-muted">{t('own.netNote')}</p>
      </Card>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('own.rides')}</h2>
      <Card className="!p-0">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 border-b border-line px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-muted">
          <span />
          <span className="text-end">{t('own.fare')}</span>
          <span className="text-end">{t('own.net')}</span>
          <span className="text-end">{t('own.yours')}</span>
        </div>
        {o.rides.map((r, i) => (
          <div key={r.id} className={`tnum grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-4 py-2.5 text-[13px] ${i ? 'border-t border-line' : ''}`}>
            <span className="min-w-0">
              <span className="block font-semibold text-navy">{fmtDate(lang, r.at)}</span>
              <span className="text-[11.5px] text-muted">{fmtDist(lang, r.distanceM)}</span>
            </span>
            <span className="text-end text-navy">{fmtNum(lang, r.fareEgp, 2)}</span>
            <span className="text-end text-muted">{fmtNum(lang, r.netEgp, 2)}</span>
            <span className="text-end font-bold text-teal-d">{fmtNum(lang, r.ownerEgp, 2)}</span>
          </div>
        ))}
      </Card>
      <p className="mt-2 text-[11.5px] text-muted">EGP · {t('own.privacy')}</p>
    </Page>
  );
}
