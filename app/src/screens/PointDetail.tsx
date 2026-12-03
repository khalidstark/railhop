import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { Bike, ShieldCheck, MapPinned, Clock } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID } from '../lib/data';
import { fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useSim } from '../state/useSim';
import { BackButton, Btn, DataTag, Sheet } from '../components/ui';
import { BikeModel } from '../components/BikeModel';

export function PointDetail() {
  const { id = CBD_ID } = useParams();
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const setScene = useMapScene((st) => st.setScene);
  useEffect(() => setScene({ kind: 'point', id }), [id, setScene]);
  const p = api.data.pointById[id];
  if (!p) return null;
  const ps = s.points[id];
  const slots = Array.from({ length: ps.capacity }, (_, i) => (i < ps.available ? 'a' : i < ps.available + ps.reserved ? 'r' : i < ps.docked ? 'o' : i < ps.docked + ps.incoming ? 'i' : 'e'));
  const kindLabel = p.kind === 'station' ? t('point.station') : p.kind === 'neighbourhood' ? t('point.neighbourhood') : t('point.demo');

  return (
    <>
      <div className="rh-back absolute start-3 top-3 z-20">
        <BackButton />
      </div>
      <Sheet maxH="64%">
        <div data-testid="point-detail">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal/12 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-teal-d">
                {kindLabel} · <span dir="ltr">{p.id}</span>
              </span>
              <h1 className="mt-2 text-[21px] font-extrabold leading-tight text-navy">{pointName(lang, p)}</h1>
              <p className="mt-0.5 text-[13px] text-muted">{lang === 'ar' ? p.station : p.stationAr}</p>
            </div>
            <BikeModel className="h-24 w-28 shrink-0" />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2" data-coach="point-stats">
            <div className="rounded-2xl bg-teal/10 p-3">
              <div className="text-[11px] font-semibold text-teal-d">{t('point.available')}</div>
              <motion.div key={ps.available} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="tnum text-[28px] font-extrabold leading-tight text-navy" data-testid="point-available">
                {fmtNum(lang, ps.available)}
              </motion.div>
              <DataTag kind="SIMULATED" note="Demo inventory, not live" />
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-[11px] font-semibold text-muted">{t('point.docks')}</div>
              <div className="tnum text-[28px] font-extrabold leading-tight text-navy">{fmtNum(lang, ps.freeDocks)}</div>
              <div className="text-[11px] text-muted">{t('point.capacity', { n: fmtNum(lang, ps.capacity) })}</div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-[11px] font-semibold text-muted">{t('point.reserved')}</div>
              <div className="tnum text-[28px] font-extrabold leading-tight text-navy">{fmtNum(lang, ps.reserved)}</div>
              <div className="text-[11px] text-muted">
                {t('point.incoming')}: <span className="tnum">{fmtNum(lang, ps.incoming)}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`${ps.docked} of ${ps.capacity} docks occupied`}>
            {slots.map((k, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className={`grid h-9 w-9 place-items-center rounded-xl ${k === 'a' ? 'bg-teal text-white' : k === 'r' ? 'bg-amber text-navy' : k === 'o' ? 'bg-navy/70 text-white' : k === 'i' ? 'bg-sky/15 text-sky ring-1 ring-dashed ring-sky' : 'bg-cloud text-line ring-1 ring-line'}`}
              >
                <Bike className="h-4.5 w-4.5" />
              </motion.span>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-muted">{ps.reservable > 0 ? t('point.walkup', { n: fmtNum(lang, ps.reservable), w: fmtNum(lang, Math.min(1, ps.available)) }) : t('point.walkupOnly')}</p>

          {(id === GIU_ID || id === CBD_ID) && (
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-navy p-3.5 text-white">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal" />
              <div>
                <div className="text-[14px] font-bold">{t('point.guarantee')}</div>
                <div className="mt-0.5 text-[12.5px] leading-snug text-white/75">{t('point.guaranteeBody')}</div>
              </div>
            </div>
          )}

          <div className="mt-3 rounded-2xl bg-cloud p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-muted">
              <MapPinned className="h-4 w-4" /> {t('point.where')} <DataTag kind={p.dataKind} note={p.source} />
            </div>
            <p className="mt-1.5 text-[13px] leading-snug text-navy">{p.method}</p>
            <p className="tnum mt-1 text-[11.5px] text-muted" dir="ltr">
              {p.lngLat[1].toFixed(5)}, {p.lngLat[0].toFixed(5)} · {p.source}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-navy">
              <Clock className="h-3.5 w-3.5 text-muted" /> {t('point.hours', { hours: api.data.business.line.hours })}
            </p>
          </div>

          {id === CBD_ID && (
            <div className="mt-4">
              <Btn full onClick={() => nav('/routes')} testid="plan-giu">
                {t('point.plan')}
              </Btn>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
