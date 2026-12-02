/**
 * The ONE interface the UI talks to. Today it is backed by the in-browser simulator
 * (src/sim, DEMO MODE — NOT LIVE). A Supabase implementation can replace `api` later
 * without touching screens: keep the same method names and the Snapshot shape.
 */
import type { AppData } from './lib/data';
import { clock } from './sim/clock';
import { SimEngine, type Result } from './sim/engine';
import type { Booking, Snapshot, Trip } from './sim/types';

export type { Result };

export interface RailhopApi {
  ready(): Promise<AppData>;
  readonly data: AppData;
  readonly persistent: boolean;
  snapshot(): Snapshot;
  subscribe(fn: () => void): () => void;
  now(): number;
  rate(): number;
  setRate(rate: number): void;
  fastForward(ms: number): void;
  setConditions(c: { closure: boolean; heat: boolean }): Promise<void>;
  reserve(input: { from: string; to: string; routeId: string; pickupInMin: number }): Promise<Result<Booking>>;
  cancelBooking(id: string): Promise<Result<null>>;
  bikeCode(bikeId: string): string;
  startRide(bookingId: string, scanned: string): Promise<Result<Trip>>;
  endRide(tripId: string, pointId: string): Promise<Result<Trip>>;
  topUp(amountEgp: number): Promise<void>;
  claimMission(id: string): Promise<Result<null>>;
  pickupMission(id: string, scanned: string): Promise<Result<null>>;
  deliverMission(id: string): Promise<Result<null>>;
  endOwnerRide(): Promise<void>;
  reset(): Promise<void>;
}

const engine = new SimEngine();

export const api: RailhopApi = {
  ready: () => engine.ready(),
  get data() {
    return engine.data;
  },
  get persistent() {
    return engine.persistent;
  },
  snapshot: () => engine.snapshot(),
  subscribe: (fn) => engine.subscribe(fn),
  now: () => clock.now(),
  rate: () => clock.rate(),
  setRate: (r) => engine.setRate(r),
  fastForward: (ms) => engine.fastForward(ms),
  setConditions: (c) => engine.setConditions(c),
  reserve: (i) => engine.reserve(i),
  cancelBooking: (id) => engine.cancelBooking(id),
  bikeCode: (id) => engine.bikeCode(id),
  startRide: (b, s) => engine.startRide(b, s),
  endRide: (t, p) => engine.endRide(t, p),
  topUp: (a) => engine.topUp(a),
  claimMission: (id) => engine.claimMission(id),
  pickupMission: (id, s) => engine.pickupMission(id, s),
  deliverMission: (id) => engine.deliverMission(id),
  endOwnerRide: () => engine.endOwnerRide(),
  reset: () => engine.reset(),
};
