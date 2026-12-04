import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Coins, ArrowRight, ArrowLeft, Check, Loader2, ScanLine } from 'lucide-react';
import { api } from '../api';
import { fmtDist, fmtNum, pointName, useT } from '../i18n';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { type MissionStatus } from '../sim/types';
import { Btn, CountUp, Page } from '../components/ui';

const FLOW: MissionStatus[] = ['OPEN', 'CLAIMED', 'IN_PROGRESS', 'DELIVERY_PENDING', 'VERIFIED', 'REWARD_POSTED'];

export function Missions() {
  const { t, lang, rtl } = useT();
  const nav = useNavigate();
  const s = useSim(500);
  const toast = useUI((st) => st.showToast);
  const m = s.missions[0];
  const prev = useRef(m?.status);
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (prev.current !== 'REWARD_POSTED' && m?.status === 'REWARD_POSTED') haptic([20, 40, 20, 40, 60]);
    prev.current = m?.status;
  }, [m?.status]);

  if (!m) return null;
  const nameA = pointName(lang, api.data.pointById[m.from]);
  const nameB = pointName(lang, api.data.pointById[m.to]);
  const idx = FLOW.indexOf(m.status);
  const done = m.status === 'REWARD_POSTED';

  const act = async (fn: () => Promise<{ ok: boolean; error?: string; vars?: Record<string, string | number> }>) => {
    const r = await fn();
    if (!r.ok && r.error) toast(t(r.error, r.vars), 'err');
    else haptic(12);
  };

  return (
    <Page title={t('mis.title')} testid="missions">
      <motion.div layout className="overflow-hidden rounded-[24px] bg-navy text-white shadow-float" data-coach="mission-card" data-testid="mission-card">
        <div className="relative p-6">
          <div className="absolute -end-10 -top-10 h-44 w-44 rounded-full bg-amber/25 blur-3xl" aria-hidden="true" />
          <div className="relative flex items-center gap-3">
            <motion.span
              className="grid h-14 w-14 place-items-center rounded-[16px] bg-amber text-navy"
              animate={done ? { rotate: [0, -12, 12, 0], scale: [1, 1.15, 1] } : {}}
              transition={{ duration: 0.6 }}
            >
              <Coins className="h-7 w-7" />
            </motion.span>
            <div>
              <div className="tnum text-[36px] font-extrabold leading-none text-amber">
                +<CountUp value={m.rewardPoints} from={done ? 0 : m.rewardPoints} format={(n) => fmtNum(lang, n)} />
              </div>
              <div className="mt-1 text-[13px] font-semibold text-white/65">HopPoints</div>
            </div>
          </div>
          <h2 className="relative mt-6 text-[22px] font-extrabold leading-snug">{t('mis.move', { a: nameA, b: nameB })}</h2>
          <div className="relative mt-3 flex items-center gap-2 text-[14px] text-white/70">
            {nameA} <Arrow className="h-4 w-4 text-teal" /> {nameB} · <span className="tnum">{fmtDist(lang, m.distanceM)}</span>
          </div>

          <div className="relative mt-6">
            <div className="flex items-center justify-between text-[13px] font-semibold">
              <span data-testid="mission-status">{t(`mst.${m.status}`)}</span>
              <span className="tnum text-white/55">
                {fmtNum(lang, Math.min(idx + 1, FLOW.length))}/{fmtNum(lang, FLOW.length)}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-teal" animate={{ width: `${((idx + 1) / FLOW.length) * 100}%` }} transition={{ duration: 0.5, ease: 'easeOut' }} />
            </div>
          </div>
        </div>

        <div className="bg-white/[.04] p-5">
          <AnimatePresence mode="wait">
            <motion.div key={m.status} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {m.status === 'OPEN' && (
                <Btn full onClick={() => act(() => api.claimMission(m.id))} testid="mission-claim" className="!min-h-[56px] !text-[16px]">
                  {t('mis.claim')}
                </Btn>
              )}
              {m.status === 'CLAIMED' && (
                <Btn full onClick={() => nav(`/scan?mission=${m.id}`)} icon={<ScanLine className="h-5 w-5" />} testid="mission-pickup" className="!min-h-[56px] !text-[16px]">
                  {t('mis.pickup')}
                </Btn>
              )}
              {m.status === 'IN_PROGRESS' && (
                <Btn full onClick={() => act(() => api.deliverMission(m.id))} testid="mission-deliver" className="!min-h-[56px] !text-[16px]">
                  {t('mis.deliver', { b: nameB })}
                </Btn>
              )}
              {(m.status === 'DELIVERY_PENDING' || m.status === 'VERIFIED') && (
                <div className="flex min-h-[56px] items-center justify-center gap-2 rounded-[16px] bg-white/10 text-[15px] font-semibold">
                  <Loader2 className="h-5 w-5 animate-spin text-teal" /> {t('mis.verifying')}
                </div>
              )}
              {done && (
                <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} className="flex min-h-[56px] items-center justify-center gap-2 rounded-[16px] bg-teal text-[16px] font-bold" data-testid="mission-posted">
                  <Check className="h-5 w-5" /> {t('mis.posted', { n: fmtNum(lang, m.rewardPoints) })}
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
      <p className="mt-4 px-1 text-[14px] leading-relaxed text-muted">{t('mis.sub')}</p>
    </Page>
  );
}
