import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Bike, Car, Footprints, ThermometerSun, Construction, AlertTriangle, SlidersHorizontal, Info } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID } from '../lib/data';
import { fmtDist, fmtEgp, fmtEgpInt, fmtNum, pointName, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { haptic, useSim } from '../state/useSim';
import { planCbdToGiu, type TripOption } from '../sim/planner';
import { BackButton, Btn, Sheet } from '../components/ui';

const ICON = { walk: Footprints, bike: Bike, car: Car } as const;

function Toggle({ on, onChange, icon: Icon, label, testid }: { on: boolean; onChange: (v: boolean) => void; icon: typeof ThermometerSun; label: string; testid: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      data-testid={testid}
      onClick={() => {
        haptic(12);
        onChange(!on);
      }}
      className="press flex min-h-[48px] w-full items-center gap-3 rounded-[14px] px-3 text-[14px] font-semibold text-navy hover:bg-cloud"
    >
      <Icon className={`h-5 w-5 ${on ? 'text-danger' : 'text-muted'}`} />
      <span className="flex-1 text-start">{label}</span>
      <span className={`relative h-6 w-10 rounded-full transition-colors ${on ? 'bg-danger' : 'bg-[#cfd9e1]'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'start-[18px]' : 'start-0.5'}`} />
      </span>
    </button>
  );
}

function OptionCard({ o, selected, onSelect }: { o: TripOption; selected: boolean; onSelect: () => void }) {
  const { t, lang } = useT();
  const Icon = ICON[o.id];
  const blocked = !o.available;
  const best = o.tags.includes('best') && !blocked;
  const price = o.cost.value === null ? '' : o.cost.value === 0 ? t('routes.free') : o.id === 'car' ? `~${fmtEgpInt(lang, o.cost.value)}` : fmtEgp(lang, o.cost.value);
  return (
    <motion.button
      layout
      onClick={onSelect}
      data-testid={`opt-${o.id}`}
      aria-pressed={selected}
      whileTap={{ scale: 0.98 }}
      className={`relative flex min-h-[76px] w-full items-center gap-4 rounded-[18px] px-4 py-3 text-start transition-colors ${
        selected ? (o.id === 'bike' ? 'bg-teal/10 ring-2 ring-teal' : 'bg-white ring-2 ring-navy/70') : 'bg-cloud ring-1 ring-transparent hover:ring-line'
      }`}
    >
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] ${blocked ? 'bg-white text-muted' : o.id === 'bike' ? 'bg-teal text-white' : 'bg-white text-navy'}`}>
        <Icon className="h-6 w-6" strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`text-[16px] font-bold ${blocked ? 'text-muted' : 'text-navy'}`}>{t(`mode.${o.id}`)}</span>
          {best && <span className="rounded-full bg-teal px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white">{t('routes.best')}</span>}
        </span>
        <span className="tnum mt-0.5 block text-[13.5px] font-medium text-muted">
          {blocked ? t('routes.unavailable') : price}
        </span>
      </span>
      <span className="text-end">
        <span className={`tnum block text-[28px] font-extrabold leading-none tracking-tight ${blocked ? 'text-muted line-through' : 'text-navy'}`}>{fmtNum(lang, Math.round(o.minutes.value ?? 0))}</span>
        <span className="text-[12px] font-semibold text-muted">{t('common.min')}</span>
      </span>
    </motion.button>
  );
}

export function Routes() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const setScene = useMapScene((st) => st.setScene);
  const opts = useMemo(() => planCbdToGiu(api.data, s), [s]);
  const [sel, setSel] = useState<'walk' | 'bike' | 'car'>('bike');
  const [condOpen, setCondOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const o = opts.find((x) => x.id === sel)!;
  const bike = opts.find((x) => x.id === 'bike')!;
  useEffect(() => setScene({ kind: 'routes', selected: sel }), [sel, setScene]);
  useEffect(() => {
    if (!condOpen) return;
    const close = (e: PointerEvent) => {
      if (!popRef.current?.contains(e.target as Node)) setCondOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [condOpen]);

  const setCond = (c: Partial<{ closure: boolean; heat: boolean }>) => api.setConditions({ ...s.conditions, ...c });
  const active = Number(s.conditions.closure) + Number(s.conditions.heat);
  const reasons = [...bike.reasons, ...o.reasons.filter((r) => o.id !== 'bike' && r.severity !== 'info')].filter((r, i, a) => a.findIndex((x) => x.key === r.key) === i);

  return (
    <>
      <div className="rh-back absolute start-4 top-4 z-20">
        <BackButton to="/" />
      </div>

      <Sheet maxH="60%">
        <div data-testid="routes">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-navy">{pointName(lang, api.data.pointById[GIU_ID])}</h1>
              <p className="mt-0.5 text-[14px] font-medium text-muted">
                {t('routes.fromTo', { p: pointName(lang, api.data.pointById[CBD_ID]) })} · {fmtDist(lang, bike.distance.value ?? 0)}
              </p>
            </div>
            <div className="relative" ref={popRef} data-coach="conditions">
              <button
                onClick={() => setCondOpen((v) => !v)}
                data-testid="conditions-chip"
                aria-expanded={condOpen}
                className={`press flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${active ? 'bg-danger/10 text-danger' : 'bg-cloud text-navy'}`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                {active ? t('routes.condActive', { n: fmtNum(lang, active) }) : t('routes.conditions')}
              </button>
              <AnimatePresence>
                {condOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="absolute end-0 top-12 z-30 w-64 rounded-[18px] bg-white p-2 shadow-float ring-1 ring-line"
                  >
                    <Toggle on={s.conditions.closure} onChange={(v) => setCond({ closure: v })} icon={Construction} label={t('routes.closure')} testid="toggle-closure" />
                    <Toggle on={s.conditions.heat} onChange={(v) => setCond({ heat: v })} icon={ThermometerSun} label={t('routes.heat')} testid="toggle-heat" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <AnimatePresence>
            {reasons.map((r) => (
              <motion.div
                key={r.key}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                data-testid={`reason-${r.key}`}
                className="overflow-hidden"
              >
                <div className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[13.5px] font-medium leading-snug ${r.severity === 'block' ? 'bg-danger/8 text-danger' : 'bg-amber/15 text-[#7a4a00]'}`}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{t(r.key, Object.fromEntries(Object.entries(r.vars ?? {}).map(([k, v]) => [k, typeof v === 'number' ? fmtNum(lang, v) : v])))}</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          <div className="mt-4 flex flex-col gap-2.5" data-coach="options">
            {opts.map((x) => (
              <OptionCard key={x.id} o={x} selected={x.id === sel} onSelect={() => setSel(x.id)} />
            ))}
          </div>

          <div className="sticky bottom-0 -mx-6 mt-4 bg-gradient-to-t from-white via-white to-white/0 px-6 pb-1 pt-3">
            {sel === 'bike' ? (
              <Btn full disabled={!bike.bookable} onClick={() => nav('/quote')} testid="book-bike" className="!min-h-[56px] !text-[16px]">
                {t('routes.bookCta', { fare: fmtEgp(lang, bike.cost.value ?? 0) })}
              </Btn>
            ) : (
              <p className="flex min-h-[56px] items-center justify-center gap-2 rounded-[16px] bg-cloud px-4 text-center text-[14px] font-medium text-muted">
                <Info className="h-4 w-4 shrink-0" />
                {sel === 'walk' ? t('routes.walkInfo') : t('routes.carInfo')}
              </p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
