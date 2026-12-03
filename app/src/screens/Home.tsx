import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Search, GraduationCap, Coins, ChevronRight, ChevronLeft, MapPin } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID } from '../lib/data';
import { fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useSim } from '../state/useSim';
import { DataTag, LogoMark } from '../components/ui';

export function Home() {
  const { t, lang, rtl } = useT();
  const nav = useNavigate();
  const setScene = useMapScene((s) => s.setScene);
  const s = useSim();
  useEffect(() => setScene({ kind: 'home' }), [setScene]);
  const cbd = api.data.pointById[CBD_ID];
  const ps = s.points[CBD_ID];
  const openMission = s.missions.find((m) => m.status === 'OPEN');
  const Chev = rtl ? ChevronLeft : ChevronRight;
  const counts = Object.values(s.points);
  const empties = counts.filter((p) => p.status === 'empty').length;

  return (
    <>
      <div className="rh-col rh-col-top absolute inset-x-3 top-3 z-20 flex flex-col gap-2" data-testid="home">
        <button
          onClick={() => nav('/search')}
          data-coach="search"
          data-testid="search-bar"
          className="press flex min-h-[54px] w-full items-center gap-3 rounded-2xl bg-white px-3 text-start shadow-float ring-1 ring-line"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy">
            <LogoMark size={24} dark />
          </span>
          <span className="flex-1 text-[15px] font-semibold text-muted">{t('home.where')}</span>
          <Search className="h-5 w-5 text-navy" />
        </button>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => nav('/routes')} className="press flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-navy px-3.5 text-[13px] font-semibold text-white shadow-card" data-testid="chip-giu">
            <GraduationCap className="h-4 w-4 text-teal" /> {t('home.goGiu')}
          </button>
          <span className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-white/95 px-3 text-[12px] font-semibold text-navy shadow-card ring-1 ring-line">
            {t('home.points', { n: fmtNum(lang, api.data.business.network.points) })} <DataTag kind="DERIVED" note="2 per East-monorail station, placed on the OSM street graph" />
          </span>
          <span className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-white/95 px-3 text-[12px] font-semibold text-navy shadow-card ring-1 ring-line">
            {t('home.legend')} <DataTag kind="SIMULATED" note={`${empties} empty points right now (demo seed)`} />
          </span>
        </div>
      </div>

      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        className="rh-col rh-col-bottom absolute inset-x-3 bottom-[92px] z-20 flex flex-col gap-2"
      >
        <div className="rounded-3xl bg-white p-4 shadow-float ring-1 ring-line" data-coach="home-card">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted">
            <MapPin className="h-3.5 w-3.5" /> {t('home.nearby')}
          </div>
          <button onClick={() => nav(`/point/${CBD_ID}`)} className="press mt-1 flex w-full items-center gap-3 text-start" data-testid="home-cbd">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[17px] font-extrabold text-navy">{pointName(lang, cbd)}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="tnum font-bold text-navy">{t('home.bikesAt', { n: fmtNum(lang, ps.available) })}</span>
                <DataTag kind="SIMULATED" note="Demo inventory" />
                <span>·</span>
                <span className="tnum">{fmtNum(lang, ps.freeDocks)} / {fmtNum(lang, ps.capacity)} {t('point.docks').toLowerCase()}</span>
              </div>
            </div>
            <Chev className="h-5 w-5 text-muted" />
          </button>
          <div className="mt-3 flex gap-2">
            <button onClick={() => nav('/routes')} className="press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-teal px-3 text-[14px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(22,184,166,.6)]">
              <GraduationCap className="h-5 w-5" /> {pointName(lang, api.data.pointById[GIU_ID])}
            </button>
          </div>
        </div>
        {openMission && (
          <button onClick={() => nav('/missions')} className="press flex min-h-[52px] items-center gap-3 rounded-2xl bg-navy px-4 text-start text-white shadow-float" data-testid="home-mission">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber text-navy">
              <Coins className="h-4.5 w-4.5" />
            </span>
            <span className="flex-1 text-[13.5px] font-semibold">{t('home.missionsNear')}</span>
            <span className="tnum font-extrabold text-amber">+{fmtNum(lang, openMission.rewardPoints)}</span>
            <DataTag kind="SIMULATED" dark />
          </button>
        )}
      </motion.div>
    </>
  );
}
