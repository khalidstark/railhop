import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { api } from '../api';
import { CBD_ID, GIU_ID } from '../lib/data';
import { useT } from '../i18n';
import { useUI } from '../state/ui';

interface Step {
  key: string;
  path: string | (() => string);
  target?: string;
  prepare?: () => Promise<void> | void;
}

const routeIdNow = () => (api.snapshot().conditions.closure ? 'CBD-GIU-bike-detour' : 'CBD-GIU-bike');

/** Guided demo: pitch-script steps 2–15, one sentence each. */
export const STEPS: Step[] = [
  { key: 'c.home', path: '/', target: '[data-coach="home-card"]', prepare: () => useUI.getState().setMode('rider') },
  { key: 'c.search', path: '/search?q=GIU', target: '[data-coach="giu-result"]' },
  { key: 'c.routes', path: '/routes', target: '[data-coach="options"]', prepare: async () => { if (api.snapshot().conditions.closure || api.snapshot().conditions.heat) await api.setConditions({ closure: false, heat: false }); } },
  { key: 'c.conditions', path: '/routes', target: '[data-coach="conditions"]', prepare: async () => { const c = api.snapshot().conditions; if (!c.closure || c.heat) await api.setConditions({ closure: true, heat: false }); } },
  { key: 'c.point', path: `/point/${CBD_ID}`, target: '[data-coach="point-stats"]' },
  { key: 'c.quote', path: '/quote', target: '[data-coach="quote-card"]' },
  {
    key: 'c.reservation',
    path: '/reservation',
    target: '[data-coach="countdown"]',
    prepare: async () => {
      const s = api.snapshot();
      if (!s.activeBooking && !s.activeTrip) await api.reserve({ from: CBD_ID, to: GIU_ID, routeId: routeIdNow(), pickupInMin: 10 });
    },
  },
  { key: 'c.scan', path: '/scan', target: '[data-coach="simulate-scan"]' },
  {
    key: 'c.ride',
    path: '/ride',
    target: '[data-coach="ride-stats"]',
    prepare: async () => {
      const s = api.snapshot();
      if (s.activeBooking && !s.activeTrip) await api.startRide(s.activeBooking.id, api.bikeCode(s.activeBooking.bikeId));
      api.setRate(30);
    },
  },
  {
    key: 'c.receipt',
    path: '/receipt',
    target: '[data-coach="receipt"]',
    prepare: async () => {
      const s = api.snapshot();
      const tr = s.activeTrip;
      if (tr) {
        const r = api.data.routes[tr.routeId];
        const needS = (r.lengthM / 1000 / 15) * 3600;
        const elapsed = (s.now - tr.startedAt) / 1000;
        if (elapsed < needS) api.fastForward((needS - elapsed + 5) * 1000);
        await api.endRide(tr.id, tr.to);
      }
      api.setRate(1);
    },
  },
  { key: 'c.trips', path: '/trips', target: '[data-coach="trips-list"]' },
  { key: 'c.wallet', path: '/wallet', target: '[data-coach="hop-card"]' },
  { key: 'c.missions', path: '/missions', target: '[data-coach="mission-card"]' },
  { key: 'c.owner', path: '/owner', target: '[data-coach="owner-status"]', prepare: () => useUI.getState().setMode('owner') },
  { key: 'c.end', path: '/profile', target: '[data-coach="ops-link"]' },
];

export function CoachMarks() {
  const demo = useUI((s) => s.demo);
  const setDemo = useUI((s) => s.setDemo);
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const { t } = useT();
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [busy, setBusy] = useState(false);

  // ?demo=1 starts the guided demo
  useEffect(() => {
    if (params.get('demo') === '1' && !demo.active) {
      useUI.getState().setOnboarded(true);
      setDemo({ active: true, step: 0 });
      go(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = STEPS[demo.step];

  async function go(i: number) {
    const s = STEPS[i];
    if (!s) return;
    setBusy(true);
    try {
      await s.prepare?.();
    } finally {
      setBusy(false);
    }
    setDemo({ active: true, step: i });
    const path = typeof s.path === 'function' ? s.path() : s.path;
    nav(path === '/receipt' ? `/receipt/${api.snapshot().trips[0]?.id ?? ''}` : path);
  }

  // track target rect
  useLayoutEffect(() => {
    if (!demo.active || !step?.target) {
      setRect(null);
      return;
    }
    const upd = () => {
      const el = document.querySelector(step.target!) as HTMLElement | null;
      const root = document.querySelector('[data-coach-root]') as HTMLElement | null;
      if (!el || !root) return setRect(null);
      const r = el.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      setRect(new DOMRect(r.x - rr.x, r.y - rr.y, r.width, r.height));
    };
    upd();
    const id = window.setInterval(upd, 250);
    return () => clearInterval(id);
  }, [demo.active, step, loc.pathname]);

  if (!demo.active || !step) return null;
  const last = demo.step === STEPS.length - 1;
  const cardTop = rect && rect.y + rect.height / 2 > 420;

  return (
    <div className="pointer-events-none absolute inset-0 z-[60]" data-coach-root>
      {rect && (
        <motion.div
          className="absolute rounded-2xl ring-[3px] ring-amber"
          animate={{ left: rect.x - 6, top: rect.y - 6, width: rect.width + 12, height: rect.height + 12 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}
          style={{ boxShadow: '0 0 0 9999px rgba(8,23,38,.45)' }}
        />
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={demo.step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`rh-coach-card pointer-events-auto absolute inset-x-3 rounded-3xl bg-navy p-4 text-white shadow-float ${cardTop ? 'top-10' : 'bottom-24'}`}
          role="dialog"
          aria-label="Guided demo"
          data-testid="coach"
        >
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-teal">
            <span>{t('coach.step', { i: demo.step + 2, n: STEPS.length + 1 })}</span>
            <button className="press grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label={t('coach.skip')} onClick={() => setDemo({ active: false, step: 0 })}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[15px] font-semibold leading-snug">{t(step.key)}</p>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex flex-1 gap-1" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i <= demo.step ? 'bg-teal' : 'bg-white/15'}`} />
              ))}
            </div>
            {demo.step > 0 && (
              <button className="press min-h-[44px] rounded-xl px-3 text-sm font-semibold text-white/80" onClick={() => go(demo.step - 1)} disabled={busy}>
                {t('coach.back')}
              </button>
            )}
            {last ? (
              <button className="press min-h-[44px] rounded-xl bg-teal px-4 text-sm font-bold" onClick={() => setDemo({ active: false, step: 0 })} data-testid="coach-next">
                {t('coach.done')}
              </button>
            ) : (
              <button className="press min-h-[44px] rounded-xl bg-teal px-4 text-sm font-bold disabled:opacity-60" onClick={() => go(demo.step + 1)} disabled={busy} data-testid="coach-next">
                {t('coach.next')}
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
