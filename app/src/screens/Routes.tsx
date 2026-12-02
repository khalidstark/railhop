import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Bike, Bus, Footprints, ThermometerSun, Construction, AlertTriangle, Ban, Info, Clock, Navigation } from 'lucide-react';
import { api } from '../api';
import { CBD_ID } from '../lib/data';
import { fmtDist, fmtEgp, fmtMin, fmtNum, fmtTime, useT } from '../i18n';
import { useMapScene } from '../state/mapScene';
import { haptic, useSim } from '../state/useSim';
import { planCbdToGiu, type TripOption } from '../sim/planner';
import { BackButton, Btn, DataTag, Sheet } from '../components/ui';

const ICON = { walk: Footprints, bike: Bike, shuttle: Bus } as const;
const COLOR = { walk: 'text-navy bg-navy/8', bike: 'text-teal-d bg-teal/12', shuttle: 'text-sky bg-sky/12' } as const;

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
      className={`press flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl px-3 text-[13px] font-semibold ring-1 ${on ? 'bg-danger/10 text-danger ring-danger/40' : 'bg-cloud text-navy ring-line'}`}
    >
      <Icon className="h-4.5 w-4.5" />
      <span className="flex-1 text-start">{label}</span>
      <span className={`relative h-6 w-10 rounded-full transition-colors ${on ? 'bg-danger' : 'bg-[#c8d3dc]'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'start-[18px]' : 'start-0.5'}`} />
      </span>
    </button>
  );
}

function OptionCard({ o, selected, onSelect }: { o: TripOption; selected: boolean; onSelect: () => void }) {
  const { t, lang } = useT();
  const Icon = ICON[o.id];
  const blocked = !o.available;
  return (
    <motion.button
      layout
      onClick={onSelect}
      data-testid={`opt-${o.id}`}
      aria-pressed={selected}
      className={`press relative flex min-h-[64px] w-full items-center gap-3 rounded-2xl p-3 text-start ring-1 transition-colors ${selected ? 'bg-white shadow-card ring-2 ring-teal' : 'bg-cloud/70 ring-line'} ${blocked ? 'opacity-90' : ''}`}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${blocked ? 'bg-danger/10 text-danger' : COLOR[o.id]}`}>{blocked ? <Ban className="h-5 w-5" /> : <Icon className="h-5 w-5" />}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="text-[15px] font-bold text-navy">{t(`mode.${o.id}`)}</span>
          {o.tags.includes('fastest') && !blocked && <span className="rounded-md bg-teal px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{t('routes.fastest')}</span>}
          {o.replaced && !blocked && <span className="rounded-md bg-amber/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#8a5300]">{t('routes.rerouted')}</span>}
          {blocked && <span className="rounded-md bg-danger px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{t('routes.unavailable')}</span>}
        </span>
        <span className="tnum mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
          <span>{fmtDist(lang, o.distance.value ?? 0)}</span>
          <span>·</span>
          <span className="font-semibold text-navy">{o.cost.value === null ? t('routes.fareUnknown') : o.cost.value === 0 ? t('routes.free') : fmtEgp(lang, o.cost.value)}</span>
          {o.cost.value !== 0 && <DataTag kind={o.cost.kind} note={o.cost.note} />}
        </span>
      </span>
      <span className="text-end">
        <span className={`tnum block text-[22px] font-extrabold leading-none ${blocked ? 'text-muted line-through' : 'text-navy'}`}>{fmtNum(lang, Math.round(o.minutes.value ?? 0))}</span>
        <span className="mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold text-muted">
          {t('common.min')} <DataTag kind={o.minutes.kind} note={o.minutes.note} />
        </span>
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
  const [sel, setSel] = useState<'walk' | 'bike' | 'shuttle'>('bike');
  const o = opts.find((x) => x.id === sel)!;
  useEffect(() => setScene({ kind: 'routes', selected: sel }), [sel, setScene]);

  const setCond = (c: Partial<{ closure: boolean; heat: boolean }>) => api.setConditions({ ...s.conditions, ...c });

  return (
    <>
      <div className="absolute inset-x-3 top-3 z-20 flex items-center gap-2" data-testid="routes">
        <BackButton to="/" />
        <div className="flex min-h-[50px] flex-1 items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow-float ring-1 ring-line">
          <div className="flex flex-col items-center gap-0.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-sky" />
            <span className="h-3 w-px bg-line" />
            <span className="h-2 w-2 rounded-full bg-teal" />
          </div>
          <div className="min-w-0 flex-1 text-[13px] leading-tight">
            <div className="truncate font-semibold text-muted">{t('home.cbdStation')}</div>
            <div className="truncate font-bold text-navy">{t('search.giu')}</div>
          </div>
        </div>
      </div>

      <Sheet maxH="56%">
        <div className="flex items-center justify-between">
          <h1 className="text-[19px] font-extrabold tracking-tight text-navy">{t('routes.title')}</h1>
          <span className="text-[11px] font-semibold text-muted">{fmtTime(lang, s.now)}</span>
        </div>

        <div className="mt-3" data-coach="conditions">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-muted">
            {t('routes.conditions')} <DataTag kind="SIMULATED" note={t('routes.condNote')} />
          </div>
          <div className="flex gap-2">
            <Toggle on={s.conditions.heat} onChange={(v) => setCond({ heat: v })} icon={ThermometerSun} label={t('routes.heat')} testid="toggle-heat" />
            <Toggle on={s.conditions.closure} onChange={(v) => setCond({ closure: v })} icon={Construction} label={t('routes.closure')} testid="toggle-closure" />
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2" data-coach="options">
          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
            {t('routes.distNote')} <DataTag kind="DERIVED" note="Shortest paths on the OSM street graph" />
          </div>
          {opts.map((x) => (
            <OptionCard key={x.id} o={x} selected={x.id === sel} onSelect={() => setSel(x.id)} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={sel + JSON.stringify(s.conditions)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3">
            {o.reasons.map((r, i) => (
              <div
                key={i}
                data-testid={`reason-${r.key}`}
                className={`mb-2 flex items-start gap-2 rounded-2xl p-3 text-[13px] font-medium leading-snug ${r.severity === 'block' ? 'bg-danger/8 text-danger ring-1 ring-danger/25' : r.severity === 'warn' ? 'bg-amber/15 text-[#7a4a00] ring-1 ring-amber/40' : 'bg-sky/8 text-[#1f4fa8] ring-1 ring-sky/20'}`}
              >
                {r.severity === 'info' ? <Info className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
                <span>{t(r.key, Object.fromEntries(Object.entries(r.vars ?? {}).map(([k, v]) => [k, typeof v === 'number' ? fmtNum(lang, v) : v])))}</span>
              </div>
            ))}

            <div className="rounded-2xl bg-cloud p-3">
              <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-muted">{t('routes.breakdown')}</div>
              <ul className="flex flex-col gap-1.5">
                {o.legs.map((l, i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px]">
                    <span className="flex-1 text-navy">{t(l.labelKey)}</span>
                    {l.distanceM && <span className="tnum text-muted">{fmtDist(lang, l.distanceM.value ?? 0)}</span>}
                    <span className="tnum min-w-[56px] text-end font-semibold text-navy">{fmtMin(lang, l.minutes.value ?? 0, 1)}</span>
                    <DataTag kind={l.minutes.kind} note={l.minutes.note} />
                  </li>
                ))}
                {o.id === 'bike' && (
                  <>
                    <li className="flex items-center gap-2 text-[13px]">
                      <span className="flex-1 text-navy">{t('routes.bikesAt')}</span>
                      <span className="tnum font-semibold text-navy">{fmtNum(lang, o.bikesAvailable?.value ?? 0)}</span>
                      <DataTag kind="SIMULATED" note="Demo inventory" />
                    </li>
                    <li className="flex items-center gap-2 text-[13px]">
                      <span className="flex-1 text-navy">{t('routes.parkingAt')}</span>
                      <span className="tnum font-semibold text-navy">{fmtNum(lang, o.parkingFree?.value ?? 0)}</span>
                      <DataTag kind="SIMULATED" note="Demo dock capacity" />
                    </li>
                    <li className="flex items-center gap-2 border-t border-line pt-1.5 text-[13px]">
                      <span className="flex-1 text-navy">{t('routes.fare')}</span>
                      <span className="tnum font-bold text-navy">{fmtEgp(lang, o.cost.value ?? 0)}</span>
                      <DataTag kind="ASSUMPTION" note={o.cost.note} />
                    </li>
                  </>
                )}
                {o.id === 'shuttle' && o.nextDeparture && (
                  <>
                    <li className="flex items-center gap-2 text-[13px]">
                      <Clock className="h-3.5 w-3.5 text-muted" />
                      <span className="flex-1 text-navy">{t('routes.nextDep')}</span>
                      <span className="tnum font-semibold text-navy">{fmtTime(lang, o.nextDeparture)}</span>
                      <DataTag kind="SIMULATED" note="SIMULATED timetable" />
                    </li>
                    <li className="flex items-center gap-2 text-[13px]">
                      <span className="flex-1 text-navy">{t('routes.seats')}</span>
                      <span className="tnum font-semibold text-navy">{fmtNum(lang, o.seatsLeft?.value ?? 0)}</span>
                      <DataTag kind="SIMULATED" />
                    </li>
                    <li className="flex items-center gap-2 border-t border-line pt-1.5 text-[13px]">
                      <span className="flex-1 text-navy">{t('routes.fare')}</span>
                      <span className="font-bold text-navy">{t('routes.fareUnknown')}</span>
                      <DataTag kind="UNKNOWN" note={o.cost.note} />
                    </li>
                  </>
                )}
              </ul>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="sticky bottom-0 -mx-5 mt-3 bg-gradient-to-t from-white via-white to-white/0 px-5 pb-1 pt-3">
          {sel === 'bike' ? (
            <div className="flex gap-2">
              <Btn variant="secondary" onClick={() => nav(`/point/${CBD_ID}`)} icon={<Navigation className="h-4 w-4" />} className="!px-3 whitespace-nowrap">
                {t('routes.pointDetail')}
              </Btn>
              <Btn full disabled={!o.bookable} onClick={() => nav('/quote')} testid="book-bike">
                {t('routes.book')}
              </Btn>
            </div>
          ) : (
            <p className="rounded-2xl bg-cloud p-3 text-center text-[13px] font-medium text-muted">{sel === 'walk' ? t('routes.walkInfo') : t('routes.shuttleInfo')}</p>
          )}
        </div>
      </Sheet>
    </>
  );
}
