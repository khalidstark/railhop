import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { Check, ExternalLink, Activity } from 'lucide-react';
import { api } from '../api';
import { fareKm } from '../lib/data';
import { fmtClock, fmtDate, fmtDist, fmtEgp, fmtNum, pointName, useT } from '../i18n';
import { useSim } from '../state/useSim';
import { Btn, DataTag } from '../components/ui';

export function Receipt() {
  const { id } = useParams();
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const trip = s.trips.find((x) => x.id === id) ?? s.trips.find((x) => x.status === 'COMPLETED');
  useEffect(() => {
    if (!trip) nav('/trips', { replace: true });
  }, [trip, nav]);
  if (!trip || trip.status !== 'COMPLETED') return null;
  const b = api.data.business;
  const to = s.points[trip.to];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rh-panel absolute inset-0 z-10 flex flex-col bg-cloud" data-testid="receipt">
      <div className="scroll-y no-scrollbar flex-1 px-5 pb-8 pt-8">
        <div className="flex flex-col items-center text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} className="grid h-20 w-20 place-items-center rounded-full bg-teal shadow-[0_12px_30px_-8px_rgba(22,184,166,.7)]">
            <Check className="h-10 w-10 text-white" strokeWidth={3} />
          </motion.div>
          <h1 className="mt-4 text-[24px] font-extrabold text-navy">{t('rc.title')}</h1>
          <p className="mt-1 text-[14px] text-muted">{t('rc.thanks')}</p>
        </div>

        <div className="relative mt-6 rounded-3xl bg-white p-5 shadow-card ring-1 ring-line" data-coach="receipt">
          <div className="flex items-center justify-between text-[12px] text-muted">
            <span dir="ltr">{trip.id} · {trip.bikeId}</span>
            <span>{fmtDate(lang, trip.endedAt ?? s.now)}</span>
          </div>
          <div className="mt-3 flex items-start gap-3">
            <div className="flex flex-col items-center gap-0.5 pt-1" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-sky" />
              <span className="h-6 w-px bg-line" />
              <span className="h-2.5 w-2.5 rounded-full bg-teal" />
            </div>
            <div className="text-[14px] font-semibold text-navy">
              <div>{pointName(lang, api.data.pointById[trip.from])}</div>
              <div className="mt-3">{pointName(lang, api.data.pointById[trip.to])}</div>
            </div>
          </div>
          <div className="my-4 border-t border-dashed border-line" />
          <dl className="tnum grid grid-cols-2 gap-y-3 text-[14px]">
            <dt className="text-muted">{t('rc.duration')}</dt>
            <dd className="flex items-center justify-end gap-1.5 font-semibold text-navy">
              {fmtClock(lang, trip.durationS ?? 0)} <DataTag kind="SIMULATED" note="Demo clock (may run faster than real time)" />
            </dd>
            <dt className="text-muted">{t('rc.distance')}</dt>
            <dd className="flex items-center justify-end gap-1.5 font-semibold text-navy">
              {fmtDist(lang, trip.distanceM ?? 0)} <DataTag kind="DERIVED" note="Length of the real route ridden" />
            </dd>
            <dt className="text-muted">{t('quote.firstKm')}</dt>
            <dd className="text-end font-semibold text-navy">{fmtEgp(lang, b.fare.first_km_egp)}</dd>
            <dt className="text-muted">{t('quote.perKm', { km: fmtNum(lang, Math.max(0, fareKm(trip.distanceM ?? 0) - 1), 1), rate: fmtNum(lang, b.fare.per_km_after_egp, 1) })}</dt>
            <dd className="text-end font-semibold text-navy">{fmtEgp(lang, (trip.fareEgp ?? 0) - b.fare.first_km_egp)}</dd>
          </dl>
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-navy px-4 py-3 text-white">
            <span className="flex items-center gap-2 text-[14px] font-bold">
              {t('rc.fare')} <DataTag kind="ASSUMPTION" dark note="Business case fare formula" />
            </span>
            <span className="tnum text-[22px] font-extrabold" data-testid="receipt-fare">
              {fmtEgp(lang, trip.fareEgp ?? 0)}
            </span>
          </div>
          <p className="mt-2 text-center text-[12px] text-muted">{t('rc.paid')} · SIMULATED</p>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-teal/10 p-3.5 ring-1 ring-teal/30">
          <Activity className="h-5 w-5 shrink-0 text-teal-d" />
          <div className="flex-1 text-[13px] font-semibold text-navy">
            {t('rc.ops')} · <span className="tnum">{pointName(lang, api.data.pointById[trip.to])}: {fmtNum(lang, to.docked)}/{fmtNum(lang, to.capacity)}</span>
          </div>
          <a href={`${import.meta.env.BASE_URL}ops`} target="_blank" rel="noreferrer" className="press grid h-11 w-11 place-items-center rounded-xl bg-white text-navy ring-1 ring-line" aria-label={t('rc.openOps')}>
            <ExternalLink className="h-4.5 w-4.5" />
          </a>
        </div>

        <div className="mt-6 flex gap-2">
          <Btn variant="secondary" className="flex-1" onClick={() => nav('/trips')}>
            {t('rc.trips')}
          </Btn>
          <Btn className="flex-1" onClick={() => nav('/')} testid="receipt-done">
            {t('rc.done')}
          </Btn>
        </div>
      </div>
    </motion.div>
  );
}
