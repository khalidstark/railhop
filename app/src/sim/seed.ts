import { CBD_ID, GIU_ID, fareEgp, type AppData } from '../lib/data';
import { POLICY, type Bike, type OwnerRide } from './types';

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED = 20261205;
export const OWNER_BIKE = 'RH-017';

export interface SeedState {
  bikes: Bike[];
  ownerHistory: OwnerRide[];
  ownerRideStartedAt: number;
  walletEgp: number;
}

/**
 * All counts here are SIMULATED. Fleet size (132) and bikes per point (3) come from the
 * business case (label PLAN); the distribution across points is generated with a fixed seed.
 * Imbalance fixture: the GIU campus point is heavily stocked, the CBD station point is short.
 */
export function makeSeed(data: AppData, seedTime: number): SeedState {
  const r = rng(SEED);
  const fleet = data.pilot.bikes; // optimised pilot fleet (45)
  const fixed: Record<string, number> = { [GIU_ID]: 10, [CBD_ID]: 2 };
  const onOwnerRide = 1;
  const maintenance = 2;
  const others = data.points.filter((p) => p.pilot && !(p.id in fixed));
  let remaining = fleet - Object.values(fixed).reduce((a, b) => a + b, 0) - onOwnerRide - maintenance;

  const counts: Record<string, number> = { ...fixed };
  for (const p of data.points) if (!(p.id in counts)) counts[p.id] = 0;
  // fill evenly, then shuffle bikes around to create a realistic uneven picture
  let i = 0;
  while (remaining > 0) {
    const p = others[i % others.length];
    if (counts[p.id] < 3) {
      counts[p.id]++;
      remaining--;
    }
    i++;
    if (i > 10000) break;
  }
  for (let k = 0; k < 10; k++) {
    const a = others[Math.floor(r() * others.length)];
    const b = others[Math.floor(r() * others.length)];
    if (a.id !== b.id && counts[a.id] > 0 && counts[b.id] < a.capacity) {
      counts[a.id]--;
      counts[b.id]++;
    }
  }

  const bikes: Bike[] = [];
  let n = 1;
  const id = () => `RH-${String(n++).padStart(3, '0')}`;
  // order: points in data order, so ids are stable
  for (const p of data.points) {
    for (let c = 0; c < counts[p.id]; c++) {
      const bid = id();
      bikes.push({ id: bid, at: p.id, status: 'idle', owner: 'operator' });
    }
  }
  for (let c = 0; c < maintenance; c++) bikes.push({ id: id(), at: null, status: 'maintenance', owner: 'operator' });
  // community-owned bikes: every 9th bike (SIMULATED)
  bikes.forEach((b, k) => {
    if (k % 9 === 4) b.owner = 'community';
  });
  // "your" bike as demo owner: on a ride (rider location is never shown to owners)
  const ownerBike: Bike = { id: OWNER_BIKE, at: null, status: 'owner_ride', owner: 'you' };
  const clash = bikes.findIndex((b) => b.id === OWNER_BIKE);
  if (clash >= 0) bikes[clash].id = id();
  bikes.push(ownerBike);

  // Owner ride history: SIMULATED rides on real point-to-point bike paths; fares from the business-case formula.
  const linkRoutes = Object.values(data.routes).filter((x) => x.kind === 'point_link' && x.mode === 'bike' && x.lengthM < 3000);
  const share = data.business.owners.cash_share_of_net_ride_revenue_pct / 100;
  const ownerHistory: OwnerRide[] = [];
  for (let k = 0; k < 7; k++) {
    const route = linkRoutes[Math.floor(r() * linkRoutes.length)];
    const fare = fareEgp(data.business, route.lengthM);
    const net = Math.round(fare * (1 - POLICY.payment_fee_pct / 100) * 100) / 100;
    ownerHistory.push({
      id: `OR-${k + 1}`,
      at: seedTime - (k + 1) * (5 + Math.floor(r() * 14)) * 3600_000,
      routeId: route.id,
      distanceM: route.lengthM,
      fareEgp: fare,
      netEgp: net,
      ownerEgp: Math.round(net * share * 100) / 100,
      status: 'SETTLED',
    });
  }

  return { bikes, ownerHistory, ownerRideStartedAt: seedTime - 9 * 60_000, walletEgp: 150 };
}
