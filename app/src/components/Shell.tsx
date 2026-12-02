import { useEffect, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Bike, Home, Receipt, User, Wallet, Coins, Clock3 } from 'lucide-react';
import { DemoBanner, Toast, Wordmark } from './ui';
import { MapStage } from './MapStage';
import { CoachMarks } from './CoachMarks';
import { fmtClock, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';

/** On wide screens the app sits in a centred phone frame; on phones it fills the screen. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  return (
    <div className="flex h-full w-full items-stretch justify-center bg-[radial-gradient(1200px_600px_at_20%_10%,#1b3a5c_0%,#0b1f33_55%,#081726_100%)] md:items-center">
      <aside className="me-14 hidden max-w-sm flex-col gap-6 text-white lg:flex" aria-hidden="false">
        <Wordmark dark size="lg" />
        <p className="text-2xl font-semibold leading-snug text-white/90">{t('app.tagline')}</p>
        <p className="text-sm leading-relaxed text-white/60">
          {lang === 'ar'
            ? 'نموذج أولي قابل للتثبيت. الجغرافيا حقيقية (OpenStreetMap، المونوريل، المباني)؛ الدراجات والحجوزات والمدفوعات محاكاة.'
            : 'Installable prototype. Real geography (OpenStreetMap, the monorail line, buildings); bikes, bookings and payments are simulated.'}
        </p>
        <div className="flex flex-wrap gap-2 text-sm">
          <a className="press rounded-xl bg-white/10 px-4 py-2.5 font-semibold ring-1 ring-white/15 hover:bg-white/15" href={`${import.meta.env.BASE_URL}?demo=1`}>
            {lang === 'ar' ? 'العرض الموجّه' : 'Guided demo'}
          </a>
          <a className="press rounded-xl bg-white/10 px-4 py-2.5 font-semibold ring-1 ring-white/15 hover:bg-white/15" href={`${import.meta.env.BASE_URL}ops`} target="_blank" rel="noreferrer">
            {lang === 'ar' ? 'لوحة العمليات ↗' : 'Ops view ↗'}
          </a>
        </div>
        <span className="w-fit rounded-md bg-amber px-2 py-1 text-[11px] font-bold text-navy">{t('demo.banner')}</span>
      </aside>
      <div className="relative h-full w-full overflow-hidden bg-cloud md:h-[min(880px,calc(100vh-48px))] md:w-[410px] md:rounded-[44px] md:shadow-[0_40px_80px_-20px_rgba(0,0,0,.6),0_0_0_10px_#102A43,0_0_0_12px_#334E68]">
        {children}
      </div>
    </div>
  );
}

const MAIN_TABS = ['/', '/trips', '/wallet', '/profile', '/missions', '/owner'];

function TabBar() {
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
    <nav className="absolute inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-[26px] bg-white/95 px-1 py-1.5 shadow-float ring-1 ring-line backdrop-blur" aria-label="Main">
      {items.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          data-coach={`tab-${to.slice(1) || 'home'}`}
          className={({ isActive }) =>
            `press relative flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[10.5px] font-semibold ${isActive ? 'text-teal-d' : 'text-muted hover:text-navy'}`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && <motion.span layoutId="tabpill" className="absolute inset-0 rounded-2xl bg-teal/10" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <Icon className="relative h-[21px] w-[21px]" strokeWidth={isActive ? 2.4 : 2} />
              <span className="relative">{label}</span>
            </>
          )}
        </NavLink>
      ))}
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
      className="press absolute inset-x-3 top-9 z-30 flex min-h-[44px] items-center gap-2 rounded-2xl bg-navy px-4 py-2 text-start text-sm font-semibold text-white shadow-float"
      data-testid="active-banner"
    >
      <Clock3 className="h-4 w-4 text-teal" />
      <span className="flex-1">{tr ? t('ride.title') : t('res.title')}</span>
      {b && !tr && <span className="tnum rounded-lg bg-white/10 px-2 py-0.5">{fmtClock(lang, (b.expiresAt - s.now) / 1000)}</span>}
    </motion.button>
  );
}

export function AppShell() {
  const loc = useLocation();
  const { lang } = useT();
  const showTabs = MAIN_TABS.includes(loc.pathname);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  return (
    <PhoneFrame>
      <div className="flex h-full flex-col">
        <DemoBanner />
        <div className="relative min-h-0 flex-1">
          <MapStage />
          <Outlet />
          <ActiveBanner />
          {showTabs && <TabBar />}
          <Toast />
          <CoachMarks />
        </div>
      </div>
    </PhoneFrame>
  );
}
