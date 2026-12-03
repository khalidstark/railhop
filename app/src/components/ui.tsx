import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Info, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useT } from '../i18n';
import { useUI } from '../state/ui';
import { haptic } from '../state/useSim';

export function LogoMark({ size = 36, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path d="M11 32V15C11 12.2 14.5 11 16.2 13.2L27.8 30.8C29.5 33 33 31.8 33 29V12" stroke="#16B8A6" strokeWidth="3.8" strokeLinecap="round" />
      <circle cx="11" cy="32" r="4.5" fill={dark ? '#FFFFFF' : '#102A43'} />
      <circle cx="33" cy="12" r="4.5" fill="#4C85E8" />
    </svg>
  );
}

export function Wordmark({ dark = false, size = 'md' }: { dark?: boolean; size?: 'md' | 'lg' }) {
  return (
    <div className="flex items-center gap-2" dir="ltr">
      <LogoMark size={size === 'lg' ? 52 : 30} dark={dark} />
      <span className={`font-extrabold tracking-tight ${size === 'lg' ? 'text-4xl' : 'text-lg'} ${dark ? 'text-white' : 'text-navy'}`}>RAILHOP</span>
    </div>
  );
}

export function DemoBanner({ wide = false }: { wide?: boolean }) {
  const { t } = useT();
  return (
    <div role="status" className="relative z-40 flex h-7 shrink-0 items-center justify-center gap-2 bg-amber px-3 text-[11px] font-bold tracking-wide text-navy" data-testid="demo-banner">
      <span className="relative inline-block h-2 w-2 rounded-full bg-navy" />
      <span>{t('demo.banner')}</span>
      {wide && <span className="hidden font-medium opacity-80 sm:inline">· {t('demo.bannerSub')}</span>}
    </div>
  );
}

const KIND_STYLE: Record<string, string> = {
  OBSERVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  DERIVED: 'bg-sky-50 text-[#1f4fa8] ring-sky-200',
  ESTIMATED: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  SIMULATED: 'bg-amber-50 text-[#8a5300] ring-amber-200',
  UNKNOWN: 'bg-slate-100 text-slate-700 ring-slate-300',
  ASSUMPTION: 'bg-violet-50 text-violet-800 ring-violet-200',
};

/** A small chip naming where a number comes from (data_kind). Tap for an explanation. */
export function DataTag({ kind, note, dark = false }: { kind: string; note?: string; dark?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex">
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setOpen((o) => !o);
          }
        }}
        className={`inline-flex h-[18px] cursor-help items-center rounded-[5px] px-1.5 text-[9.5px] font-bold uppercase tracking-wider ring-1 ring-inset ${dark ? 'bg-white/10 text-white/85 ring-white/20' : KIND_STYLE[kind] ?? KIND_STYLE.UNKNOWN}`}
        aria-label={`${kind}: ${t(`dk.${kind}`)}`}
        dir="ltr"
      >
        {kind}
      </span>
      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute bottom-6 start-0 z-50 w-56 rounded-xl bg-navy p-3 text-start text-[11.5px] font-medium normal-case leading-snug tracking-normal text-white shadow-float"
          >
            <span className="block font-bold">{t(`dk.${kind}`)}</span>
            {note && <span className="mt-1 block text-white/75">{note}</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

type BtnProps = {
  children: ReactNode;
  onClick?: () => void | Promise<unknown>;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'onDark' | 'onDarkDanger';
  full?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
  testid?: string;
  coach?: string;
  type?: 'button' | 'submit';
};

export function Btn({ children, onClick, variant = 'primary', full, disabled, icon, className = '', testid, coach, type = 'button' }: BtnProps) {
  const [busy, setBusy] = useState(false);
  const styles = {
    primary: 'bg-teal text-white shadow-[0_8px_20px_-6px_rgba(22,184,166,.6)] hover:bg-teal-d',
    secondary: 'bg-white text-navy ring-1 ring-line hover:bg-cloud',
    ghost: 'bg-transparent text-navy hover:bg-navy/5',
    danger: 'bg-white text-danger ring-1 ring-danger/30 hover:bg-red-50',
    dark: 'bg-navy text-white hover:bg-navy-2',
    onDark: 'bg-white/[.06] text-white ring-1 ring-white/15 hover:bg-white/10',
    onDarkDanger: 'bg-white/[.06] text-[#ffb3b3] ring-1 ring-white/15 hover:bg-white/10',
  }[variant];
  return (
    <button
      type={type}
      data-testid={testid}
      data-coach={coach}
      disabled={disabled || busy}
      onClick={async () => {
        if (!onClick) return;
        haptic(8);
        const r = onClick();
        if (r instanceof Promise) {
          setBusy(true);
          try {
            await r;
          } finally {
            setBusy(false);
          }
        }
      }}
      className={`press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${styles} ${full ? 'w-full' : ''} ${className}`}
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function BackButton({ to, dark = false }: { to?: string; dark?: boolean }) {
  const nav = useNavigate();
  const { t, rtl } = useT();
  const Icon = rtl ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={t('common.back')}
      onClick={() => (to ? nav(to) : nav(-1))}
      className={`press grid h-11 w-11 shrink-0 place-items-center rounded-full ${dark ? 'bg-white/10 text-white' : 'bg-white text-navy shadow-card ring-1 ring-line'}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

/** Bottom sheet that slides up over the map. */
export function Sheet({ children, className = '', maxH = '62%' }: { children: ReactNode; className?: string; maxH?: string }) {
  return (
    <motion.section
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 60, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      className={`rh-panel absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[28px] bg-white shadow-sheet ${className}`}
      style={{ maxHeight: maxH }}
    >
      <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden="true" />
      <div className="scroll-y no-scrollbar min-h-0 flex-1 px-5 pb-5 pt-3">{children}</div>
    </motion.section>
  );
}

/** Full-height page (non-map screens). */
export function Page({ title, children, back, action, testid }: { title: string; children: ReactNode; back?: string | true; action?: ReactNode; testid?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="rh-panel absolute inset-0 z-10 flex flex-col bg-cloud"
      data-testid={testid}
    >
      <header className="flex items-center gap-3 px-5 pb-3 pt-4">
        {back && <BackButton to={back === true ? undefined : back} />}
        <h1 className="flex-1 text-[22px] font-extrabold tracking-tight text-navy">{title}</h1>
        {action}
      </header>
      <div className="scroll-y no-scrollbar min-h-0 flex-1 px-5 pb-28 md:pb-8">{children}</div>
    </motion.div>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/70 ${onClick ? 'press cursor-pointer' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function Stat({ label, value, kind, note, big }: { label: string; value: ReactNode; kind?: string; note?: string; big?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted">
        <span className="truncate">{label}</span>
        {kind && <DataTag kind={kind} note={note} />}
      </div>
      <div className={`tnum mt-0.5 font-extrabold tracking-tight text-navy ${big ? 'text-3xl' : 'text-lg'}`}>{value}</div>
    </div>
  );
}

export function Toast() {
  const toast = useUI((s) => s.toast);
  const clear = useUI((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(clear, 3200);
    return () => clearTimeout(id);
  }, [toast, clear]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-10 z-[70] flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            className={`pointer-events-auto flex max-w-sm items-start gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-float ${toast.tone === 'err' ? 'bg-danger' : toast.tone === 'warn' ? 'bg-[#9a5b00]' : 'bg-navy'}`}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function Divider() {
  return <div className="my-3 h-px bg-line" />;
}
