import { useUI } from '../state/ui';
import { S, type StrKey } from './strings';

export type Lang = 'en' | 'ar';

export function translate(lang: Lang, key: StrKey | string, vars?: Record<string, string | number>): string {
  const entry = (S as Record<string, readonly [string, string]>)[key];
  let s = entry ? entry[lang === 'ar' ? 1 : 0] : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useT() {
  const lang = useUI((s) => s.lang);
  const t = (key: StrKey | string, vars?: Record<string, string | number>) => translate(lang, key, vars);
  return { t, lang, rtl: lang === 'ar' };
}

const loc = (lang: Lang) => (lang === 'ar' ? 'ar-EG' : 'en-GB');

export function fmtNum(lang: Lang, n: number, digits = 0) {
  return new Intl.NumberFormat(loc(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

export function fmtEgp(lang: Lang, n: number) {
  return `${fmtNum(lang, n, 2)} ${lang === 'ar' ? 'ج.م' : 'EGP'}`;
}

export function fmtEgpInt(lang: Lang, n: number) {
  return `${fmtNum(lang, n, 0)} ${lang === 'ar' ? 'ج.م' : 'EGP'}`;
}

export function fmtDist(lang: Lang, m: number) {
  if (m >= 1000) return `${fmtNum(lang, m / 1000, 2)} ${lang === 'ar' ? 'كم' : 'km'}`;
  return `${fmtNum(lang, Math.round(m))} ${lang === 'ar' ? 'م' : 'm'}`;
}

export function fmtMin(lang: Lang, min: number, digits = 0) {
  return `${fmtNum(lang, min, digits)} ${lang === 'ar' ? 'د' : 'min'}`;
}

export function fmtTime(lang: Lang, ts: number) {
  return new Intl.DateTimeFormat(loc(lang), { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).format(ts);
}

export function fmtDate(lang: Lang, ts: number) {
  return new Intl.DateTimeFormat(loc(lang), { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(ts);
}

export function fmtClock(lang: Lang, seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  const str = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  return lang === 'ar' ? str.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]) : str;
}

const SHORT: Record<string, [string, string]> = {
  S132: ['CBD', 'حي المال'],
  S131: ['Al-Azhar', 'الأزهر'],
  S126: ['AUC', 'الجامعة الأمريكية'],
  S115: ['El Musheer', 'المشير'],
  S117: ['One Ninety', 'وان ناينتي'],
  S134: ['Government District', 'الحي الحكومي'],
};

/** Friendly point names: "CBD Station", "GIU Campus", "Al-Andalus · Neighbourhood". */
export function pointName(lang: Lang, p: { station: string; stationAr: string; kind: string; stationId?: string; id?: string }, short = false) {
  if (p.id?.includes('-S') && p.kind === 'neighbourhood') return p.station + ' · ' + p.id.split('-').at(-1);
  if (p.kind === 'demo_destination') return lang === 'ar' ? 'حرم GIU' : 'GIU Campus';
  const sh = p.stationId && SHORT[p.stationId] ? SHORT[p.stationId][lang === 'ar' ? 1 : 0] : lang === 'ar' ? p.stationAr : p.station;
  if (p.kind === 'station') return lang === 'ar' ? `محطة ${sh}` : `${sh} Station`;
  if (short) return sh;
  return lang === 'ar' ? `${sh} · الحي` : `${sh} · Neighbourhood`;
}
