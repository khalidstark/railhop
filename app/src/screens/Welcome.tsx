import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { fmtNum, useT } from '../i18n';
import { useUI } from '../state/ui';
import { DataTag, DemoBanner, LogoMark } from '../components/ui';
import { assetUrl, availableAssets } from '../lib/assets';

function Illustration({ i }: { i: number }) {
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    availableAssets().then((s) => {
      const f = `images/onboarding-${i + 1}.webp`;
      if (s.has(f)) setImg(assetUrl(f));
    });
  }, [i]);
  if (img) return <img src={img} alt="" className="h-full w-full rounded-[32px] object-cover object-center" />;
  // Fallback: brand illustration drawn in SVG
  return (
    <svg viewBox="0 0 320 240" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B3A5C" />
          <stop offset="1" stopColor="#102A43" />
        </linearGradient>
      </defs>
      <rect width="320" height="240" rx="32" fill="url(#sky)" />
      {/* buildings */}
      {[20, 58, 92, 210, 246, 282].map((x, k) => (
        <rect key={x} x={x} y={150 - (k % 3) * 22 - 20} width="28" height={(k % 3) * 22 + 40} rx="3" fill="#243B53" />
      ))}
      {/* monorail */}
      <path d="M0 96 C 80 80, 160 112, 320 90" stroke="#E2E9EF" strokeOpacity=".25" strokeWidth="8" fill="none" />
      <path d="M0 96 C 80 80, 160 112, 320 90" stroke="#16B8A6" strokeWidth="2.5" strokeDasharray="6 7" fill="none" />
      <rect x="120" y="82" width="58" height="18" rx="9" fill="#FFFFFF" />
      <rect x="128" y="86" width="42" height="6" rx="3" fill="#4C85E8" />
      {/* street */}
      <path d="M0 200 H320" stroke="#334E68" strokeWidth="26" />
      <path d="M0 200 H320" stroke="#F3AC4D" strokeWidth="2" strokeDasharray="10 12" />
      {i === 0 && (
        <g>
          <circle cx="60" cy="178" r="8" fill="#F3AC4D" />
          <path d="M60 186 v14 M54 214 l6-14 6 14" stroke="#F3AC4D" strokeWidth="4" strokeLinecap="round" />
          <path d="M80 160 H 290" stroke="#F3AC4D" strokeWidth="2" strokeDasharray="2 6" />
          <text x="236" y="150" fill="#F3AC4D" fontSize="18" fontWeight="800" fontFamily="Inter">1 km</text>
        </g>
      )}
      {i === 1 && (
        <g>
          <circle cx="70" cy="196" r="13" stroke="#16B8A6" strokeWidth="4" fill="none" />
          <circle cx="118" cy="196" r="13" stroke="#16B8A6" strokeWidth="4" fill="none" />
          <path d="M70 196 L88 172 H108 L118 196 M88 172 L80 160 M108 172 L104 162 H114" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
          {[160, 210, 260].map((x) => (
            <g key={x}>
              <circle cx={x} cy="160" r="12" fill="#16B8A6" />
              <circle cx={x} cy="160" r="5" fill="#fff" />
            </g>
          ))}
        </g>
      )}
      {i === 2 && (
        <g>
          <circle cx="80" cy="162" r="22" fill="#16B8A6" />
          <path d="M70 162 l7 7 14-15" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M120 162 C 170 130, 200 130, 240 160" stroke="#fff" strokeWidth="3" strokeDasharray="4 6" fill="none" />
          <circle cx="252" cy="160" r="22" fill="#4C85E8" />
          <text x="252" y="167" fill="#fff" fontSize="16" fontWeight="800" textAnchor="middle" fontFamily="Inter">+150</text>
        </g>
      )}
    </svg>
  );
}

export function Welcome() {
  const { t, lang, rtl } = useT();
  const setLang = useUI((s) => s.setLang);
  const setOnboarded = useUI((s) => s.setOnboarded);
  const nav = useNavigate();
  const [phase, setPhase] = useState<'splash' | 'lang' | 0 | 1 | 2>('splash');
  const b = api.data.business;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [lang, rtl]);

  useEffect(() => {
    if (phase !== 'splash') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => setPhase('lang'), reduced ? 300 : 1700);
    return () => clearTimeout(id);
  }, [phase]);

  const finish = () => {
    setOnboarded(true);
    nav('/', { replace: true });
  };

  const slides = [
    { title: t('ob1.title'), body: t('ob1.body', { riders: fmtNum(lang, b.line.riders_per_day), cap: fmtNum(lang, b.line.capacity_per_day), pct: fmtNum(lang, b.line.utilization_pct, 1) }), tag: 'SOURCED', note: b.line.source },
    { title: t('ob2.title'), body: t('ob2.body', { points: fmtNum(lang, b.network.points), stations: fmtNum(lang, b.line.stations) }), tag: 'DERIVED', note: 'OSM street graph + RAILHOP demand model' },
    { title: t('ob3.title'), body: t('ob3.body'), tag: 'SIMULATED', note: 'Missions and HopPoints are demo-only' },
  ];
  const Next = rtl ? ArrowLeft : ArrowRight;

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-navy text-white" data-testid="welcome">
      <DemoBanner />
      <AnimatePresence mode="wait">
        {phase === 'splash' && (
          <motion.div key="splash" exit={{ opacity: 0, scale: 1.04 }} className="flex flex-1 flex-col items-center justify-center gap-5">
            <motion.svg width="112" height="112" viewBox="0 0 44 44" fill="none" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }}>
              <path d="M11 32V15C11 12.2 14.5 11 16.2 13.2L27.8 30.8C29.5 33 33 31.8 33 29V12" stroke="#16B8A6" strokeWidth="3.8" strokeLinecap="round" strokeDasharray="70" strokeDashoffset="70" style={{ animation: 'draw 1.1s .2s ease forwards' }} />
              <motion.circle cx="11" cy="32" r="4.5" fill="#fff" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15 }} />
              <motion.circle cx="33" cy="12" r="4.5" fill="#4C85E8" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1 }} />
            </motion.svg>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="text-center" dir="ltr">
              <div className="text-4xl font-extrabold tracking-tight">RAILHOP</div>
              <div className="mt-2 text-sm font-medium text-white/70">{t('app.tagline')}</div>
            </motion.div>
          </motion.div>
        )}
        {phase === 'lang' && (
          <motion.div key="lang" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col justify-between px-6 pb-8 pt-12 md:mx-auto md:w-full md:max-w-[480px] md:justify-center md:gap-12">
            <div>
              <LogoMark size={56} dark />
              <h1 className="mt-6 text-3xl font-extrabold leading-tight">{t('welcome.choose')}</h1>
              <p className="mt-2 text-white/65">Choose your language · اختر لغتك</p>
            </div>
            <div className="flex flex-col gap-3">
              {(['en', 'ar'] as const).map((l) => (
                <button
                  key={l}
                  data-testid={`lang-${l}`}
                  onClick={() => {
                    setLang(l);
                    setPhase(0);
                  }}
                  className={`press flex min-h-[64px] items-center justify-between rounded-2xl px-5 text-lg font-bold ring-1 ${lang === l ? 'bg-teal text-white ring-teal' : 'bg-white/5 ring-white/15 hover:bg-white/10'}`}
                >
                  <span className={l === 'ar' ? 'font-[IBM_Plex_Sans_Arabic]' : ''}>{l === 'en' ? 'English' : 'العربية'}</span>
                  <span className="text-xs font-semibold uppercase tracking-widest opacity-70">{l === 'en' ? 'LTR' : 'RTL'}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
        {typeof phase === 'number' && (
          <motion.div key={`ob${phase}`} initial={{ opacity: 0, x: rtl ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: rtl ? 30 : -30 }} className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-6 md:mx-auto md:w-full md:max-w-[560px]">
            <div className="flex justify-end">
              <button className="press min-h-[44px] rounded-xl px-3 text-sm font-semibold text-white/70" onClick={finish} data-testid="ob-skip">
                {t('welcome.skip')}
              </button>
            </div>
            <div className="mt-1 min-h-[180px] w-full flex-1 overflow-hidden rounded-[32px] ring-1 ring-white/10">
              <Illustration i={phase} />
            </div>
            <div className="mt-5">
              <div className="mb-2 flex items-center gap-2">
                <DataTag kind={slides[phase].tag === 'SOURCED' ? 'OBSERVED' : slides[phase].tag} note={slides[phase].note} dark />
              </div>
              <h2 className="text-[26px] font-extrabold leading-tight">{slides[phase].title}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-white/75">{slides[phase].body}</p>
            </div>
            <div className="my-4 flex justify-center gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === phase ? 'w-6 bg-teal' : 'w-1.5 bg-white/25'}`} />
              ))}
            </div>
            {phase < 2 ? (
              <button onClick={() => setPhase((phase + 1) as 1 | 2)} className="press flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-teal text-base font-bold" data-testid="ob-next">
                {t('welcome.next')} <Next className="h-5 w-5" />
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <button onClick={finish} className="press min-h-[54px] rounded-2xl bg-teal text-base font-bold" data-testid="ob-guest">
                  {t('welcome.guest')}
                </button>
                <button disabled className="min-h-[48px] rounded-2xl text-sm font-semibold text-white/50" title={t('welcome.signinNote')}>
                  {t('welcome.signin')} · <span className="font-normal">{t('welcome.signinNote')}</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
