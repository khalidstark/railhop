import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Snapshot } from '../sim/types';

/** Live snapshot of the simulated backend; re-renders on events and every `tickMs` (demo clock). */
export function useSim(tickMs = 1000): Snapshot {
  const [snap, setSnap] = useState<Snapshot>(() => api.snapshot());
  useEffect(() => {
    const update = () => setSnap(api.snapshot());
    const un = api.subscribe(update);
    const id = window.setInterval(update, tickMs);
    update();
    return () => {
      un();
      clearInterval(id);
    };
  }, [tickMs]);
  return snap;
}

export function haptic(pattern: number | number[] = 10) {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}
