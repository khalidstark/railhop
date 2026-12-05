import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Bike, EyeOff, ArrowLeftRight, Square } from 'lucide-react';
import { api } from '../api';
import { fmtEgp, fmtNum, fmtTime, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { DEBUG } from '../state/modes';
import { Btn, CountUp, Page } from '../components/ui';

export function Owner() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const setMode = useUI((st) => st.setMode);
  const o = s.owner;
  const pct = api.data.business.owners.cash_share_of_net_ride_revenue_pct;
  const mins = o.rideStartedAt ? Math.max(0, Math.round((s.now - o.rideStartedAt) / 60_000)) : 0;

  return (
    <Page title={t('own.title')} testid="owner">
      <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative overflow-hidden rounded-[24px] bg-navy p-6 text-white shadow-float" data-coach="owner-status" data-testid="owner-status">
        <div className="absolute -end-12 -top-12 h-48 w-48 rounded-full bg-teal/25 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-4">
          <div className="relative grid h-20 w-20 shrink-0 place-items-center">
            {o.onRide && <span className="pulse-ring absolute inset-0 rounded-full text-teal" />}
            <span className={`relative grid h-20 w-20 place-items-center rounded-full ${o.onRide ? 'bg-teal' : 'bg-white/15'}`}>
              <Bike className="h-10 w-10" />
            </span>
          </div>
          <div>
            <div className="text-[22px] font-extrabold leading-tight">{o.onRide ? t('own.onRide') : t('own.docked')}</div>
            {o.onRide && o.rideStartedAt && <div className="tnum mt-1 text-[14px] text-white/65">{t('own.since', { t: fmtTime(lang, o.rideStartedAt), m: fmtNum(lang, mins) })}</div>}
          </div>
        </div>

        <div className="relative mt-8">
          <div className="tnum text-[44px] font-extrabold leading-none tracking-tight" data-testid="owner-earned">
            <CountUp value={o.earnedEgp} from={0} digits={2} format={(n) => fmtEgp(lang, n)} />
          </div>
          <div className="mt-2 text-[14px] font-medium text-white/65">
            {t('own.earnedTotal')} · {fmtNum(lang, o.rides.length)} {t('own.ridesCount')}
          </div>
          <div className="mt-1 text-[14px] font-medium text-teal">{t('own.shareShort', { pct: fmtNum(lang, pct), platform: fmtNum(lang, api.data.business.owners.platform_share_of_net_ride_revenue_pct) })}</div>
        </div>

        <div className="relative mt-6 flex items-center gap-2.5 rounded-[16px] bg-white/[.07] px-4 py-3 text-[14px]">
          <EyeOff className="h-5 w-5 shrink-0 text-teal" />
          <span>{t('own.privacy')}</span>
        </div>
      </motion.div>

      <div className="mt-5 flex flex-col gap-2">
        <Btn
          full
          variant="dark"
          icon={<ArrowLeftRight className="h-5 w-5" />}
          className="!min-h-[56px] !text-[16px]"
          onClick={() => {
            setMode('rider');
            nav('/');
          }}
        >
          {t('own.back')}
        </Btn>
        {DEBUG && o.onRide && (
          <Btn variant="secondary" onClick={() => api.endOwnerRide()} icon={<Square className="h-4 w-4" />} testid="owner-end-ride">
            {t('own.endRide')}
          </Btn>
        )}
      </div>
    </Page>
  );
}
