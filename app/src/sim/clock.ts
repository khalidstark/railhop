/**
 * Demo clock. demoNow = anchorDemo + (realNow - anchorReal) * rate.
 * Shared across tabs through localStorage (+ BroadcastChannel notification from the sim).
 * A fresh demo starts at 08:05 Cairo time (morning peak) on the current date.
 */
export interface ClockState {
  anchorDemo: number;
  anchorReal: number;
  rate: number;
  seedTime: number;
}

const KEY = 'railhop.clock.v1';

export function cairoMorning(): number {
  // Egypt is UTC+2 in December (no DST); 08:05 local = 06:05 UTC.
  const d = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [y, m, day] = fmt.format(d).split('-').map(Number);
  return Date.UTC(y, m - 1, day, 6, 5, 0);
}

function fresh(): ClockState {
  const t = cairoMorning();
  return { anchorDemo: t, anchorReal: Date.now(), rate: 1, seedTime: t };
}

let state: ClockState = read();

function read(): ClockState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ClockState;
  } catch {
    /* storage blocked */
  }
  const f = fresh();
  write(f);
  return f;
}

function write(s: ClockState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export const clock = {
  now(): number {
    return state.anchorDemo + (Date.now() - state.anchorReal) * state.rate;
  },
  rate(): number {
    return state.rate;
  },
  seedTime(): number {
    return state.seedTime;
  },
  setRate(rate: number) {
    const now = this.now();
    state = { ...state, anchorDemo: now, anchorReal: Date.now(), rate };
    write(state);
  },
  fastForward(ms: number) {
    const now = this.now();
    state = { ...state, anchorDemo: now + ms, anchorReal: Date.now() };
    write(state);
  },
  reset() {
    state = fresh();
    write(state);
  },
  reload() {
    state = read();
  },
};
