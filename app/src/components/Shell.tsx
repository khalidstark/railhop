import { useEffect } from 'react';
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Bike, Home, Receipt, User, Wallet, Coins, Clock3, MonitorDot } from 'lucide-react';
import { DemoBanner, LogoMark, Toast } from './ui';
import { MapStage } from './MapStage';
import { CoachMarks } from './CoachMarks';
import { fmtClock, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { VIDEO } from '../state/modes';

const MAIN_TABS = ['/', '/trips', '/wallet', '/profile', '/missions', '/owner'];

/**
 * Navigation: a bottom tab bar on phones; on wide screens a full-height side rail
 * (the content panels sit next to it, over a full-bleed map).
 */
function TabBar({ phoneVisible }: { phoneVisible: boolean }) {
  const { t } = useT();
  const mode = useUI((s) => s.mode);
  const items =
    mode === 'owner'
      ? [
          { to: '/owner', icon: Bike, label: t('nav.owner') },
          { to: '/profile', icon: User, label: t('nav.profile') },
        ]
      : [
          { to: '/', icon: Home, label: t('nav.home') },
          { to: '/trips', icon: Receipt, label: t('nav.trips') },
          { to: '/missions', icon: Coins, label: t('nav.missions') },
          { to: '/wallet', icon: Wallet, label: t('nav.wallet') },
          { to: '/profile', icon: User, label: t('nav.profile') },
        ];
  return (
    <nav
      className={`rh-rail absolute inset-x-3 bottom-3 z-30 items-center justify-around rounded-[26px] bg-white/95 px-1 py-1.5 shadow-float ring-1 ring-line backdrop-blur ${phoneVisible ? 'flex' : 'hidden'} md:flex`}
      aria-label="Main"
    >
      <span className="mb-4 hidden md:grid md:h-12 md:w-12 md:place-items-center md:rounded-2xl md:bg-white/10" aria-hidden="true">
        <LogoMark size={32} dark />
      </span>
      {items.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          data-coach={`tab-${to.slice(1) || 'home'}`}
          className={({ isActive }) =>
            `press relative flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10.5px] font-semibold md:min-h-[60px] md:w-[64px] ${isActive ? 'text-teal-d md:text-white' : 'text-muted hover:text-navy md:text-white/60 md:hover:text-white'}`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && <motion.span layoutId="tabpill" className="absolute inset-0 rounded-2xl bg-teal/10 md:bg-teal/25" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <Icon className="relative h-[21px] w-[21px]" strokeWidth={isActive ? 2.4 : 2} />
              <span className="relative">{label}</span>
            </>
          )}
        </NavLink>
      ))}
      <a
        href={`${import.meta.env.BASE_URL}ops`}
        target="_blank"
        rel="noreferrer"
        className="press mt-auto hidden min-h-[60px] w-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10.5px] font-semibold text-white/60 hover:text-white md:flex"
      >
        <MonitorDot className="h-[21px] w-[21px]" />
        <span>Ops ↗</span>
      </a>
    </nav>
  );
}

/** Persistent strip when a reservation or ride is active (follows the mode switch). */
function ActiveBanner() {
  const s = useSim(1000);
  const { t, lang } = useT();
  const nav = useNavigate();
  const loc = useLocation();
  const b = s.activeBooking;
  const tr = s.activeTrip;
  if ((!b && !tr) || ['/reservation', '/ride', '/scan'].includes(loc.pathname)) return null;
  return (
    <motion.button
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      onClick={() => nav(tr ? '/ride' : '/reservation')}
      className="rh-mapbar-end press absolute inset-x-3 top-2 z-30 flex min-h-[44px] items-center gap-2 rounded-2xl bg-navy px-4 py-2 text-start text-sm font-semibold text-white shadow-float"
      data-testid="active-banner"
    >
      <Clock3 className="h-4 w-4 text-teal" />
      <span className="flex-1">{tr ? t('ride.title') : t('res.title')}</span>
      {b && !tr && <span className="tnum rounded-lg bg-white/10 px-2 py-0.5">{fmtClock(lang, (b.expiresAt - s.now) / 1000)}</span>}
    </motion.button>
  );
}

/** Full-screen app: map as the background, content in sheets (phone) or a side panel (desktop). */
export function AppShell() {
  const loc = useLocation();
  const { lang } = useT();
  const showTabs = MAIN_TABS.includes(loc.pathname);
  const outlet = useOutlet();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  return (
    <div className="flex h-full w-full flex-col bg-cloud">
      <DemoBanner />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <MapStage />
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={loc.pathname}
            className="pointer-events-none absolute inset-0 z-10 [&>*]:pointer-events-auto"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
        <ActiveBanner />
        <TabBar phoneVisible={showTabs} />
        <Toast />
        {!VIDEO && <CoachMarks />}
      </div>
    </div>
  );
}
