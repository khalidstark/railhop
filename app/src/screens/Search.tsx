import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { GraduationCap, MapPin, Search as SearchIcon, TrainFront } from 'lucide-react';
import { api } from '../api';
import { GIU_ID } from '../lib/data';
import { fmtNum, pointName, useT } from '../i18n';
import { useSim } from '../state/useSim';
import { BackButton, DataTag } from '../components/ui';

export function Search() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const s = useSim();
  const ql = q.trim().toLowerCase();
  const giuMatch = !ql || 'giu german international university الجامعة الألمانية'.includes(ql) || ql.includes('giu') || ql.includes('german');
  const pts = useMemo(
    () =>
      api.data.points
        .filter((p) => p.id !== GIU_ID)
        .sort((a, b) => Number(b.pilot) - Number(a.pilot))
        .filter((p) => !ql || p.station.toLowerCase().includes(ql) || p.stationAr.includes(q.trim()) || p.id.toLowerCase().includes(ql))
        .slice(0, ql ? 12 : 6),
    [ql, q],
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rh-panel absolute inset-0 z-30 flex flex-col bg-cloud" data-testid="search">
      <div className="flex items-center gap-2 px-4 pb-3 pt-4">
        <BackButton to="/" />
        <label className="flex min-h-[50px] flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-card ring-1 ring-line focus-within:ring-2 focus-within:ring-teal">
          <SearchIcon className="h-5 w-5 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('search.placeholder')}
            className="h-full flex-1 bg-transparent text-[16px] font-medium text-navy outline-none placeholder:text-muted"
            aria-label={t('search.placeholder')}
            data-testid="search-input"
          />
        </label>
      </div>
      <div className="scroll-y no-scrollbar flex-1 px-4 pb-10">
        {giuMatch && (
          <>
            <h2 className="mb-2 mt-1 text-[12px] font-bold uppercase tracking-wider text-muted">{t('search.suggest')}</h2>
            <button
              onClick={() => nav('/routes')}
              data-coach="giu-result"
              data-testid="result-giu"
              className="press flex w-full items-center gap-3 rounded-3xl bg-white p-4 text-start shadow-card ring-1 ring-line hover:ring-teal"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal/12 text-teal-d">
                <GraduationCap className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-bold text-navy">{t('search.giu')}</span>
                <span className="mt-0.5 block text-[12.5px] text-muted">{t('search.giuSub')}</span>
              </span>
              <DataTag kind="DERIVED" note="Reference point at the end of the real street path; not a surveyed gate" />
            </button>
          </>
        )}
        <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('search.stations')}</h2>
        <div className="flex flex-col gap-2">
          {pts.map((p) => (
            <button key={p.id} onClick={() => nav(`/point/${p.id}`)} className="press flex min-h-[56px] items-center gap-3 rounded-2xl bg-white px-3 py-2.5 text-start ring-1 ring-line hover:ring-teal">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cloud text-navy">{p.kind === 'station' ? <TrainFront className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-navy">{pointName(lang, p)}</span>
                <span className="tnum text-[12px] text-muted">
                  {p.pilot ? t('home.bikesAt', { n: fmtNum(lang, s.points[p.id].available) }) : t('pilot.soon')}
                </span>
              </span>
            </button>
          ))}
          {!giuMatch && pts.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-muted">{t('search.none')}</p>}
        </div>
      </div>
    </motion.div>
  );
}
