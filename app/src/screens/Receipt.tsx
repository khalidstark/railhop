import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { Clock, Route as RouteIcon } from 'lucide-react';
import { api } from '../api';
import { fmtClock, fmtDist, fmtEgp, pointName, useT } from '../i18n';
import { useSim } from '../state/useSim';
import { Btn, CountUp } from '../components/ui';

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

  return (
    <div className="rh-panel absolute inset-0 z-10 flex flex-col bg-white" data-testid="receipt">
      <div className="scroll-y no-scrollbar flex flex-1 flex-col px-6 pb-6 pt-12">
        <div className="flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 15 }}
            className="relative grid h-24 w-24 place-items-center rounded-full bg-teal shadow-[0_16px_36px_-10px_rgba(22,184,166,.8)]"
          >
            <motion.span className="absolute inset-0 rounded-full bg-teal/30" initial={{ scale: 1, opacity: 0.8 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 1.1, delay: 0.2 }} />
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <motion.path d="M12 25l8 8 16-17" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: 'easeOut' }} />
            </svg>
          </motion.div>
          <h1 className="mt-6 text-[28px] font-extrabold tracking-tight text-navy">{t('rc.title')}</h1>
          <p className="mt-1.5 max-w-[280px] text-[15px] text-muted">{t('rc.thanks')}</p>
        </div>

        <div className="mt-8 rounded-[20px] bg-cloud p-5" data-coach="receipt">
          <div className="flex items-center gap-3 text-[15px] font-semibold text-navy">
            <span className="h-2.5 w-2.5 rounded-full border-[3px] border-sky" />
            {pointName(lang, api.data.pointById[trip.from])}
          </div>
          <div className="ms-[4px] h-4 w-0.5 bg-line" />
          <div className="flex items-center gap-3 text-[15px] font-semibold text-navy">
            <span className="h-2.5 w-2.5 rounded-full bg-teal" />
            {pointName(lang, api.data.pointById[trip.to])}
          </div>
          <div className="mt-4 flex gap-5 text-[14px] text-muted">
            <span className="tnum flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> {fmtClock(lang, trip.durationS ?? 0)}
            </span>
            <span className="tnum flex items-center gap-1.5">
              <RouteIcon className="h-4 w-4" /> {fmtDist(lang, trip.distanceM ?? 0)}
            </span>
          </div>
          <div className="mt-5 flex items-end justify-between border-t border-line pt-4">
            <span className="text-[15px] font-semibold text-muted">{t('rc.total')}</span>
            <span className="tnum text-[34px] font-extrabold leading-none tracking-tight text-navy" data-testid="receipt-fare">
              <CountUp value={trip.fareEgp ?? 0} from={0} digits={2} format={(n) => fmtEgp(lang, n)} />
            </span>
          </div>
        </div>

        <div className="mt-auto pt-8">
          <Btn full onClick={() => nav('/')} testid="receipt-done" className="!min-h-[56px] !text-[16px]">
            {t('rc.done')}
          </Btn>
        </div>
      </div>
    </div>
  );
}
