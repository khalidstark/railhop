// RAILHOP line icons: one hand-drawn set on a 24 px grid, 1.8 px rounded strokes, with a small
// teal accent dot or fill on each so they read as one friendly family.

type P = { size?: number; className?: string };
const Svg = ({ size = 24, className, children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`ic ${className ?? ""}`} aria-hidden="true">{children}</svg>
);
const Dot = ({ cx, cy, r = 1.6 }: { cx: number; cy: number; r?: number }) => <circle cx={cx} cy={cy} r={r} fill="var(--ic-accent, #16B8A6)" stroke="none" />;

export const IBike = (p: P) => (<Svg {...p}><circle cx="5.5" cy="16.5" r="3.5" /><circle cx="18.5" cy="16.5" r="3.5" /><path d="M5.5 16.5 9.5 9h6.5l2.5 7.5M9.5 9l3.5 7.5h-7.5M15 6h2.5" /><path d="M8 6.5h3" /><Dot cx={13} cy={16.5} r={1.3} /></Svg>);
export const IWalk = (p: P) => (<Svg {...p}><circle cx="13" cy="4.5" r="2" /><path d="M10.5 21l2-6-2.5-2.5 1-5 3.5 3 3 1M8 11.5l2-4M13 15l2.5 6" /><Dot cx={7} cy={20} r={1.4} /></Svg>);
export const IStation = (p: P) => (<Svg {...p}><rect x="5" y="3.5" width="14" height="12" rx="4" /><path d="M5 9.5h14M9 19.5l-2 2M15 19.5l2 2M8.5 15.5v4h7v-4" /><Dot cx={8.8} cy={12.6} r={1.1} /><Dot cx={15.2} cy={12.6} r={1.1} /></Svg>);
export const IPhone = (p: P) => (<Svg {...p}><rect x="6.5" y="2.5" width="11" height="19" rx="3" /><path d="M10.5 18.5h3" /><path d="M9.5 9.5l2 2 3.5-4" stroke="var(--ic-accent, #16B8A6)" /></Svg>);
export const ICoin = (p: P) => (<Svg {...p}><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /><Dot cx={12} cy={7} r={1.3} /></Svg>);
export const IPeople = (p: P) => (<Svg {...p}><circle cx="9" cy="8" r="3" /><path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5" /><circle cx="17" cy="9.5" r="2.4" /><path d="M16 14.6c2.7-.3 4.8 1.7 4.8 4.6" /><Dot cx={17} cy={9.5} r={1.1} /></Svg>);
export const IClock = (p: P) => (<Svg {...p}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9.5 2.5h5" /><Dot cx={12} cy={13} r={1.2} /></Svg>);
export const IPin = (p: P) => (<Svg {...p}><path d="M12 21.5s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><Dot cx={12} cy={10.5} r={2.2} /></Svg>);
export const IRoute = (p: P) => (<Svg {...p}><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="5.5" r="2.5" /><path d="M8 18.5h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16" strokeDasharray="0.1 3.2" /><Dot cx={18.5} cy={5.5} r={1.1} /></Svg>);
export const IStar = (p: P) => (<Svg {...p}><path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.3l6-.8z" /><Dot cx={12} cy={11.5} r={1.4} /></Svg>);
export const IWrench = (p: P) => (<Svg {...p}><path d="M14.5 6.5a4 4 0 0 0 5 5l-8.5 8.5a2.1 2.1 0 0 1-3-3l8.5-8.5a4 4 0 0 1-2-2z" /><path d="M16 3.5l1.5 3 3 1.5" /><Dot cx={7.5} cy={18.5} r={1.1} /></Svg>);
export const ISun = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /><Dot cx={12} cy={12} r={1.4} /></Svg>);
export const IMap = (p: P) => (<Svg {...p}><path d="M3.5 6.5l5-2.5 7 2.5 5-2.5v13.5l-5 2.5-7-2.5-5 2.5z" /><path d="M8.5 4v13.5M15.5 6.5V20" /><Dot cx={12} cy={11} r={1.3} /></Svg>);
export const IChart = (p: P) => (<Svg {...p}><path d="M3.5 20.5h17" /><rect x="5.5" y="11" width="3" height="7" rx="1" /><rect x="10.5" y="7" width="3" height="11" rx="1" /><rect x="15.5" y="4" width="3" height="14" rx="1" fill="var(--ic-accent, #16B8A6)" stroke="none" /></Svg>);
export const IShield = (p: P) => (<Svg {...p}><path d="M12 2.5l7.5 3v6c0 4.8-3.2 8.3-7.5 10-4.3-1.7-7.5-5.2-7.5-10v-6z" /><path d="M8.8 12l2.2 2.2 4.2-4.4" stroke="var(--ic-accent, #16B8A6)" /></Svg>);
export const IArrow = (p: P) => (<Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>);

/** A friendly illustrated avatar (no real person): head, hair, backpack strap. */
export function Avatar({ size = 48, hue = "#F3AC4D" }: { size?: number; hue?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="avatar">
      <circle cx="24" cy="24" r="24" fill="#E7F6F4" />
      <path d="M9 46c1.5-8 7.5-12 15-12s13.5 4 15 12" fill={hue} />
      <path d="M17 36l-2 10M31 36l2 10" stroke="#102A43" strokeWidth="2" strokeLinecap="round" opacity=".5" />
      <circle cx="24" cy="21" r="8.5" fill="#C98A5E" />
      <path d="M15.5 20c0-6 4-9.5 8.5-9.5s8.5 3.5 8.5 8.5c-3 .2-6.5-1.2-8.6-4-1.7 2.8-4.8 4.6-8.4 5z" fill="#102A43" />
      <path d="M15.6 19.5c-1.2 4.5-.6 9 2.4 11.5M32.4 19c1.2 4.5.4 9.5-2.4 12" stroke="#102A43" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="21" cy="22.5" r="1" fill="#102A43" /><circle cx="27" cy="22.5" r="1" fill="#102A43" />
      <path d="M21.5 26.5c1.5 1.2 3.5 1.2 5 0" stroke="#102A43" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
