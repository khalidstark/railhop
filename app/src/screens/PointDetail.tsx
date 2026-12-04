import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { Bike, ShieldCheck, ParkingSquare } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID, fareEgp } from '../lib/data';
import { fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { useSim } from '../state/useSim';
import { BackButton, Btn, CountUp, Sheet } from '../components/ui';
import { BikeModel } from '../components/BikeModel';

export function PointDetail() {
  const { id = CBD_ID } = useParams();
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const setScene = useMapScene((st) => st.setScene);
  useEffect(() => setScene({ kind: 'point', id }), [id, setScene]);
  const [error, setError] = useState("");
  const p = api.data.pointById[id];
  if (!p) return null;
  const ps = s.points[id];
  const giu = api.data.pointById[GIU_ID];

  if (!p.pilot) {
    return (
      <>
        <div className="rh-back absolute start-4 top-4 z-20">
          <BackButton />
        </div>
        <Sheet maxH="40%">
          <div data-testid="point-detail">
            <span className="inline-flex rounded-full bg-cloud px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-muted">{t('pilot.soon')}</span>
            <h1 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight text-navy">{pointName(lang, p)}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{t('pilot.soonBody', { n: fmtNum(lang, api.data.pilot.stations.length) })}</p>
          </div>
        </Sheet>
      </>
    );
  }

  return (
    <>
      <div className="rh-back absolute start-4 top-4 z-20">
        <BackButton />
      </div>
      <Sheet maxH="62%">
        <div data-testid="point-detail">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-navy">{pointName(lang, p)}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-[14px] font-medium text-muted">
                <ParkingSquare className="h-4 w-4" /> {t('point.freeDocks', { n: fmtNum(lang, ps.freeDocks) })}
              </p>
            </div>
            <BikeModel className="h-24 w-28 shrink-0" />
          </div>

          <div className="mt-5 flex items-end gap-3" data-coach="point-stats">
            <span className="tnum text-[64px] font-extrabold leading-[0.9] tracking-tight text-navy" data-testid="point-available">
              <CountUp value={ps.available} format={(n) => fmtNum(lang, n)} />
            </span>
            <span className="pb-1.5 text-[16px] font-semibold text-muted">{t('point.ready')}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" aria-hidden="true">
            {Array.from({ length: Math.max(ps.available, 1) }, (_, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 10, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', stiffness: 400, damping: 22 }}
                className={`grid h-12 w-12 place-items-center rounded-[14px] ${ps.available ? 'bg-teal text-white shadow-[0_8px_18px_-8px_rgba(22,184,166,.8)]' : 'bg-cloud text-muted'}`}
              >
                <Bike className="h-6 w-6" />
              </motion.span>
            ))}
          </div>

          {id === CBD_ID && (
            <div className="mt-5 flex items-center gap-3 rounded-[18px] bg-navy p-4 text-white">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-teal/20">
                <ShieldCheck className="h-5 w-5 text-teal" />
              </span>
              <span className="text-[15px] font-semibold">{t('point.parkingHeld', { p: pointName(lang, giu) })}</span>
            </div>
          )}

          {Object.values(api.data.routes).filter(r => r.kind === 'launch' && r.fromId === id).map(r =>
            <button className="mt-3 block rounded-xl bg-cloud p-3" key={r.id}
              disabled={r.lengthM > 7500} onClick={async () => {
                const result = await api.reserve({from:id, to:r.toId!, routeId:r.id, pickupInMin:10});
                if (result.ok) nav('/reservation'); else setError(t(result.error, result.vars));
              }}>{lang === 'ar' ? 'حجز' : 'Reserve'} · {pointName(lang, api.data.pointById[r.toId!])} · {r.note ? (lang === "ar" ? "عبر المحطة" : "via hub") : ""} · {fareEgp(api.data.business,r.lengthM,true)} EGP · {(r.lengthM/1000).toFixed(1)} km {r.lengthM > 7500 && t("reason.tooLong")}</button>)}
          {error && <p role="alert">{error}</p>}
          {id === CBD_ID && (
            <div className="mt-5">
              <Btn full onClick={() => nav('/routes')} testid="plan-giu" className="!min-h-[56px] !text-[16px]">
                {t('home.goTo', { p: pointName(lang, giu) })}
              </Btn>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
