import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Search, Coins, ChevronRight, ChevronLeft, Bike, ArrowRight, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID } from '../lib/data';
import { fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useSim } from '../state/useSim';
import { CountUp } from '../components/ui';

export function Home() {
  const { t, lang, rtl } = useT();
  const nav = useNavigate();
  const setScene = useMapScene((s) => s.setScene);
  const s = useSim();
  useEffect(() => setScene({ kind: 'home' }), [setScene]);
  // Home always starts from normal conditions (closure / heat are shown from the route screen)
  useEffect(() => {
    const c = api.snapshot().conditions;
    if (c.closure || c.heat) api.setConditions({ closure: false, heat: false });
  }, []);
  const cbd = api.data.pointById[CBD_ID];
  const giu = api.data.pointById[GIU_ID];
  const ps = s.points[CBD_ID];
  const openMission = s.missions.find((m) => m.status === 'OPEN');
  const Chev = rtl ? ChevronLeft : ChevronRight;
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  return (
    <>
      <div className="rh-col rh-col-top absolute inset-x-4 top-4 z-20" data-testid="home">
        <button
          onClick={() => nav('/search')}
          data-coach="search"
          data-testid="search-bar"
          className="press flex min-h-[58px] w-full items-center gap-3 rounded-[20px] bg-white px-5 text-start shadow-float"
        >
          <Search className="h-5 w-5 text-teal-d" strokeWidth={2.4} />
          <span className="flex-1 text-[17px] font-semibold text-navy/55">{t('home.where')}</span>
        </button>
        <span className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-[12.5px] font-semibold text-navy shadow-card">
          <span className="h-2 w-2 rounded-full bg-teal" />
          {t('pilot.chip', { n: fmtNum(lang, api.data.pilot.points) })}
          <span className="h-2 w-2 rounded-full bg-[#B8C4CE]" />
        </span>
      </div>

      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="rh-col rh-col-bottom absolute inset-x-4 bottom-[96px] z-20 flex flex-col gap-3"
      >
        <div className="rounded-[20px] bg-white p-5 shadow-float" data-coach="home-card">
          <button onClick={() => nav(`/point/${CBD_ID}`)} className="press flex w-full items-center gap-4 text-start" data-testid="home-cbd">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] bg-teal/12 text-teal-d">
              <Bike className="h-8 w-8" strokeWidth={2.2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-muted">{t('home.nearest')}</span>
              <span className="block truncate text-[20px] font-extrabold tracking-tight text-navy">{pointName(lang, cbd)}</span>
            </span>
            <span className="text-end">
              <span className="tnum block text-[34px] font-extrabold leading-none text-navy">
                <CountUp value={ps.available} format={(n) => fmtNum(lang, n)} />
              </span>
              <span className="text-[12px] font-semibold text-muted">{t('home.bikesReady')}</span>
            </span>
            <Chev className="h-5 w-5 shrink-0 text-muted" />
          </button>
          <button
            onClick={() => nav('/routes')}
            data-testid="chip-giu"
            className="press mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[16px] bg-teal px-4 text-[16px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(22,184,166,.7)]"
          >
            {t('home.goTo', { p: pointName(lang, giu) })} <Arrow className="h-5 w-5" />
          </button>
        </div>
        {openMission && (
          <button onClick={() => nav('/missions')} className="press flex min-h-[52px] items-center gap-3 rounded-[16px] bg-navy/95 px-4 text-start text-white shadow-float backdrop-blur" data-testid="home-mission">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-amber text-navy">
              <Coins className="h-4 w-4" />
            </span>
            <span className="flex-1 text-[14px] font-semibold">{t('home.mission', { n: fmtNum(lang, openMission.rewardPoints) })}</span>
            <Chev className="h-4 w-4 text-white/60" />
          </button>
        )}
      </motion.div>
    </>
  );
}
