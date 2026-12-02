// The RAILHOP mark from the team identity prototype: a hop from station (white) to destination (sky).
export function Mark({ size = 34, dark = true }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path d="M11 32V15C11 12.2 14.5 11 16.2 13.2L27.8 30.8C29.5 33 33 31.8 33 29V12" stroke="#16B8A6" strokeWidth="3.8" strokeLinecap="round" />
      <circle cx="11" cy="32" r="4.5" fill={dark ? "#FFFFFF" : "#102A43"} />
      <circle cx="33" cy="12" r="4.5" fill="#4C85E8" />
    </svg>
  );
}

export function Wordmark({ dark = true }: { dark?: boolean }) {
  return (
    <span className="wordmark" data-dark={dark}>
      <Mark dark={dark} />
      <span className="wm-text">RAILHOP</span>
    </span>
  );
}
