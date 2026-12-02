import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Coins, ArrowRight, ArrowLeft, Check, Loader2, ScanLine, MapPin, Truck, Users, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import { fmtDist, fmtMin, fmtNum, pointName, useT } from '../i18n';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { POLICY, type MissionStatus } from '../sim/types';
import { Btn, Card, DataTag, Page } from '../components/ui';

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
    if (prev.current !== 'REWARD_POSTED' && m?.status === 'REWARD_POSTED') {
      haptic([20, 40, 20, 40, 60]);
      toast(t('mis.posted', { n: fmtNum(lang, m.rewardPoints) }));
    }
    prev.current = m?.status;
  }, [m?.status, m?.rewardPoints, toast, t, lang]);

  if (!m) return null;
  const a = api.data.pointById[m.from];
  const b = api.data.pointById[m.to];
  const pa = s.points[m.from];
  const pb = s.points[m.to];
  const idx = FLOW.indexOf(m.status);
  const nameA = pointName(lang, a, true);
  const nameB = pointName(lang, b, true);
  const minutes = (m.distanceM / 1000 / POLICY.bike_kmh) * 60;

  const act = async (fn: () => Promise<{ ok: boolean; error?: string; vars?: Record<string, string | number> }>) => {
    const r = await fn();
    if (!r.ok && r.error) toast(t(r.error, r.vars), 'err');
    else haptic(12);
  };

  return (
    <Page title={t('mis.title')} testid="missions" action={<DataTag kind="SIMULATED" />}>
      <p className="-mt-1 mb-4 text-[13.5px] text-muted">{t('mis.sub')}</p>

      <motion.div layout className="overflow-hidden rounded-[28px] bg-white shadow-float ring-1 ring-line" data-coach="mission-card" data-testid="mission-card">
        <div className="relative bg-navy p-5 text-white">
          <div className="absolute -end-8 -top-8 h-32 w-32 rounded-full bg-amber/25 blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber text-navy">
              <Coins className="h-5 w-5" />
            </span>
            <span className="tnum text-[26px] font-extrabold text-amber">+{fmtNum(lang, m.rewardPoints)}</span>
            <span className="text-[13px] font-semibold text-white/70">HopPoints</span>
            <span className="ms-auto">
              <DataTag kind="SIMULATED" dark note="Seed mission value (spec MIS-04); no cash value" />
            </span>
          </div>
          <h2 className="relative mt-3 text-[18px] font-extrabold leading-snug">{t('mis.move', { a: nameA, b: nameB })}</h2>
          <div className="relative mt-3 flex items-center gap-2 text-[12.5px]">
            <span className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
              <MapPin className="h-3.5 w-3.5" /> {nameA}
            </span>
            <Arrow className="h-4 w-4 text-teal" />
            <span className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
              <MapPin className="h-3.5 w-3.5" /> {nameB}
            </span>
          </div>
          <div className="tnum relative mt-2 flex items-center gap-2 text-[12.5px] text-white/70">
            {fmtDist(lang, m.distanceM)} <DataTag kind="DERIVED" dark note="Real CBD–GIU bike path, ridden in reverse" /> · ~{fmtMin(lang, minutes)} <DataTag kind="ESTIMATED" dark note="15 km/h ASSUMED" />
          </div>
        </div>

        <div className="p-5">
          <div className="text-[12px] font-bold uppercase tracking-wider text-muted">{t('mis.why')}</div>
          <p className="tnum mt-1 text-[13px] leading-snug text-navy">
            {t('mis.whyBody', { a: nameA, sa: fmtNum(lang, pa.available), b: nameB, sb: fmtNum(lang, pb.available), t: fmtNum(lang, pa.target) })}
          </p>

          <ol className="mt-4 flex flex-col gap-0" aria-label="Mission status">
            {FLOW.map((st, i) => (
              <li key={st} className="flex items-center gap-3">
                <div className="flex flex-col items-center">
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold transition-colors ${i < idx || m.status === 'REWARD_POSTED' ? 'bg-teal text-white' : i === idx ? 'bg-navy text-white ring-4 ring-navy/15' : 'bg-cloud text-muted ring-1 ring-line'}`}>
                    {i < idx || m.status === 'REWARD_POSTED' ? <Check className="h-4 w-4" /> : i === idx && st === 'DELIVERY_PENDING' ? <Loader2 className="h-4 w-4 animate-spin" /> : fmtNum(lang, i + 1)}
                  </span>
                  {i < FLOW.length - 1 && <span className={`h-4 w-0.5 ${i < idx ? 'bg-teal' : 'bg-line'}`} />}
                </div>
                <span className={`pb-4 text-[13.5px] ${i === idx ? 'font-bold text-navy' : 'text-muted'}`} data-testid={i === idx ? 'mission-status' : undefined}>
                  {t(`mst.${st}`)}
                </span>
              </li>
            ))}
          </ol>

          <AnimatePresence mode="wait">
            <motion.div key={m.status} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {m.status === 'OPEN' && (
                <Btn full onClick={() => act(() => api.claimMission(m.id))} testid="mission-claim">
                  {t('mis.claim')}
                </Btn>
              )}
              {m.status === 'CLAIMED' && (
                <Btn full onClick={() => nav(`/scan?mission=${m.id}`)} icon={<ScanLine className="h-5 w-5" />} testid="mission-pickup">
                  {t('mis.pickup')} · <span dir="ltr">{m.bikeId}</span>
                </Btn>
              )}
              {m.status === 'IN_PROGRESS' && (
                <Btn full onClick={() => act(() => api.deliverMission(m.id))} testid="mission-deliver">
                  {t('mis.deliver', { b: nameB })}
                </Btn>
              )}
              {(m.status === 'DELIVERY_PENDING' || m.status === 'VERIFIED') && (
                <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-cloud text-[13.5px] font-semibold text-navy">
                  <Loader2 className="h-5 w-5 animate-spin text-teal" /> {t('mis.verifying')}
                </div>
              )}
              {m.status === 'REWARD_POSTED' && (
                <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-teal text-[15px] font-bold text-white" data-testid="mission-posted">
                  <Check className="h-5 w-5" /> {t('mis.posted', { n: fmtNum(lang, m.rewardPoints) })}
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
          <p className="mt-3 flex items-start gap-1.5 text-[12px] text-muted">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t('mis.rules')}
          </p>
        </div>
      </motion.div>

      {s.moves.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-muted">
            {t('mis.proposed')} <DataTag kind="SIMULATED" note="Min-cost transport on simulated counts" />
          </h2>
          <Card>
            {s.moves.slice(0, 5).map((mv, i) => (
              <div key={i} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-line' : ''}`}>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-cloud text-navy">{mv.kind === 'community' ? <Users className="h-4 w-4" /> : <Truck className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1 text-[13px]">
                  <div className="truncate font-semibold text-navy">
                    {pointName(lang, api.data.pointById[mv.from], true)} → {pointName(lang, api.data.pointById[mv.to], true)}
                  </div>
                  <div className="tnum text-[12px] text-muted">
                    {fmtNum(lang, mv.count)} × · {fmtDist(lang, mv.distanceM)} · {mv.kind === 'community' ? t('mis.proposedNote') : t('mis.van')}
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </>
      )}
    </Page>
  );
}
