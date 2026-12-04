import { fareEgp, loadData, type AppData } from '../lib/data';
import { clock } from './clock';
import { openEventLog, type EventLog } from './eventlog';
import { project } from './project';
import { makeSeed, OWNER_BIKE, type SeedState } from './seed';
import { POLICY, type Booking, type SimEvent, type Snapshot, type Trip } from './types';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; vars?: Record<string, string | number> };
const fail = (error: string, vars?: Record<string, string | number>) => ({ ok: false as const, error, vars });

type Msg = { kind: 'event'; event: SimEvent } | { kind: 'reset' } | { kind: 'clock' };

/** In-browser simulated backend. Every operational number it produces is SIMULATED. */
export class SimEngine {
  data!: AppData;
  private seed!: SeedState;
  private seedTime = 0;
  private log!: EventLog;
  private events: SimEvent[] = [];
  private listeners = new Set<() => void>();
  private chan: BroadcastChannel | null = null;
  private cached: Snapshot | null = null;
  private cachedAt = 0;
  private readyP: Promise<AppData> | null = null;
  private timers: number[] = [];

  ready(): Promise<AppData> {
    if (!this.readyP) this.readyP = this.init();
    return this.readyP;
  }

  private async init() {
    this.data = await loadData();
    this.log = await openEventLog();
    this.seedTime = clock.seedTime();
    this.seed = makeSeed(this.data, this.seedTime);
    this.events = await this.log.all();
    try {
      this.chan = new BroadcastChannel('railhop-launch-sim');
      this.chan.onmessage = (m: MessageEvent<Msg>) => this.onRemote(m.data);
    } catch {
      this.chan = null;
    }
    window.addEventListener('storage', (e) => {
      if (e.key === 'railhop.clock.v1') {
        clock.reload();
        this.changed();
      }
    });
    this.resumePending();
    this.changed();
    return this.data;
  }

  get persistent() {
    return this.log?.persistent ?? false;
  }

  private async onRemote(msg: Msg) {
    if (msg.kind === 'reset') {
      clock.reload();
      this.seedTime = clock.seedTime();
      this.seed = makeSeed(this.data, this.seedTime);
      this.events = this.log.persistent ? await this.log.all() : [];
    } else if (msg.kind === 'clock') {
      clock.reload();
    } else if (msg.kind === 'event') {
      if (this.log.persistent) this.events = await this.log.all();
      else if (!this.events.some((e) => e.id === msg.event.id)) this.events.push(msg.event);
    }
    this.changed();
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private changed() {
    this.cached = null;
    for (const l of this.listeners) l();
  }

  /** Snapshot at the current demo time (cached for 250 ms of real time). */
  snapshot(): Snapshot {
    const real = Date.now();
    if (!this.cached || real - this.cachedAt > 250) {
      this.cached = project(this.data, this.seed, this.seedTime, this.events, clock.now());
      this.cachedAt = real;
    }
    return this.cached;
  }

  private async append(type: string, payload: any): Promise<SimEvent> {
    const ev: SimEvent = {
      id: `${type}:${this.events.length + 1}:${Math.random().toString(36).slice(2, 8)}`,
      type,
      at: clock.now(),
      data_kind: 'SIMULATED',
      payload,
    };
    const stored = await this.log.append(ev);
    this.events.push(stored);
    this.chan?.postMessage({ kind: 'event', event: stored } satisfies Msg);
    this.changed();
    return stored;
  }

  // ---------- clock ----------
  setRate(rate: number) {
    clock.setRate(rate);
    this.chan?.postMessage({ kind: 'clock' } satisfies Msg);
    this.changed();
  }
  fastForward(ms: number) {
    clock.fastForward(ms);
    this.chan?.postMessage({ kind: 'clock' } satisfies Msg);
    this.changed();
  }

  // ---------- commands ----------
  async setConditions(c: { closure: boolean; heat: boolean }) {
    await this.append('conditions.set', c);
  }

  async reserve(input: { from: string; to: string; routeId: string; pickupInMin: number }): Promise<Result<Booking>> {
    const s = this.snapshot();
    if (s.activeBooking || s.activeTrip) return fail('err.alreadyActive');
    if (s.activeMission && s.activeMission.status !== 'DELIVERY_PENDING') return fail('err.missionActive');
    if (s.conditions.heat) return fail('reason.heatBike');
    const from = s.points[input.from];
    const to = s.points[input.to];
    if (!from || !to) return fail('err.badPoint');
    if (from.reservable <= 0) return fail(from.available > 0 ? 'err.walkupOnly' : 'reason.noBikes');
    if (to.freeDocks <= 0) return fail('reason.noParking');
    const holdS = Math.min(POLICY.max_reservation_hold_seconds, input.pickupInMin * 60 + POLICY.pickup_grace_seconds);
    if (s.weeklyHoldUsedS + holdS > POLICY.rolling_reservation_budget_seconds) return fail('err.quota');
    const bike = s.bikes.find((b) => b.at === input.from && b.status === 'idle' && b.owner !== 'you');
    if (!bike) return fail('reason.noBikes');
    const route = this.data.routes[input.routeId];
    if (!route || route.mode !== 'bike') return fail('err.badPoint');
    const referenceTrip = route.id === 'CBD-GIU-bike' || route.id === 'CBD-GIU-bike-detour';
    if (referenceTrip ? input.from !== 'S132-A' || input.to !== 'GIU-DEMO'
                      : route.kind !== 'launch' || route.fromId !== input.from || route.toId !== input.to)
      return fail('err.badPoint');
    if (route.lengthM / 1000 / POLICY.bike_kmh * 60 > POLICY.max_ride_minutes) return fail('reason.tooLong');
    const now = clock.now();
    const n = s.bookings.length + 1;
    const booking: Booking = {
      id: `BK-${String(n).padStart(4, '0')}`,
      bikeId: bike.id,
      from: input.from,
      to: input.to,
      routeId: route.id,
      distanceM: route.lengthM,
      fareEgp: fareEgp(this.data.business, route.lengthM, route.kind === "launch"),
      rideMinutes: Math.round(((route.lengthM / 1000 / POLICY.bike_kmh) * 60) * 10) / 10,
      confirmedAt: now,
      pickupTargetAt: now + input.pickupInMin * 60_000,
      expiresAt: now + holdS * 1000,
      status: 'CONFIRMED',
      parkingEntitlementId: `PK-${input.to}-${n}`,
    };
    await this.append('booking.confirmed', { booking });
    return { ok: true, value: booking };
  }

  async cancelBooking(id: string): Promise<Result<null>> {
    const b = this.snapshot().bookings.find((x) => x.id === id);
    if (!b || b.status !== 'CONFIRMED') return fail('err.notActive');
    await this.append('booking.cancelled', { bookingId: id });
    return { ok: true, value: null };
  }

  bikeCode(bikeId: string) {
    return `RAILHOP:BIKE:${bikeId}`;
  }

  async startRide(bookingId: string, scanned: string): Promise<Result<Trip>> {
    const s = this.snapshot();
    const b = s.bookings.find((x) => x.id === bookingId);
    if (!b || b.status !== 'CONFIRMED') return fail(b?.status === 'EXPIRED' ? 'err.expired' : 'err.notActive');
    const code = scanned.trim();
    const m = /RH-\d{3}/.exec(code);
    if (!m) return fail('err.notRailhopQr');
    if (m[0] !== b.bikeId) return fail('err.wrongBike', { scanned: m[0], bike: b.bikeId });
    const trip: Trip = {
      id: `TR-${String(s.trips.length + 1).padStart(4, '0')}`,
      bookingId: b.id,
      bikeId: b.bikeId,
      from: b.from,
      to: b.to,
      routeId: b.routeId,
      plannedDistanceM: b.distanceM,
      startedAt: clock.now(),
      status: 'ACTIVE',
    };
    await this.append('lock.unlocked', { bikeId: b.bikeId, lock: 'SIMULATED LOCK' });
    await this.append('trip.started', { trip, bookingId: b.id });
    return { ok: true, value: trip };
  }

  async endRide(tripId: string, pointId: string): Promise<Result<Trip>> {
    const s = this.snapshot();
    const t = s.trips.find((x) => x.id === tripId);
    if (!t || t.status !== 'ACTIVE') return fail('err.notActive');
    if (pointId !== t.to) return fail('err.wrongReturn');
    const distanceM = t.plannedDistanceM;
    const fare = fareEgp(this.data.business, distanceM, this.data.routes[t.routeId].kind === "launch");
    const durationS = Math.round((clock.now() - t.startedAt) / 1000);
    await this.append('lock.locked', { bikeId: t.bikeId, pointId, lock: 'SIMULATED LOCK' });
    await this.append('trip.ended', { tripId, pointId, distanceM, fareEgp: fare, durationS });
    await this.append('payment.captured', { tripId, amountEgp: fare, method: 'SIMULATED wallet' });
    return { ok: true, value: this.snapshot().trips.find((x) => x.id === tripId)! };
  }

  async topUp(amountEgp: number) {
    await this.append('wallet.topup', { amountEgp, method: 'SIMULATED payment' });
  }

  async claimMission(id: string): Promise<Result<null>> {
    const s = this.snapshot();
    const m = s.missions.find((x) => x.id === id);
    if (!m || m.status !== 'OPEN') return fail('err.notActive');
    if (s.activeTrip || s.activeBooking) return fail('err.alreadyActive');
    if (s.activeMission) return fail('err.missionActive');
    const bike = s.bikes.find((b) => b.at === m.from && b.status === 'idle' && b.owner !== 'you');
    if (!bike) return fail('reason.noBikes');
    if (s.points[m.to].freeDocks <= 0) return fail('reason.noParking');
    await this.append('mission.claimed', { missionId: id, bikeId: bike.id });
    return { ok: true, value: null };
  }

  async pickupMission(id: string, scanned: string): Promise<Result<null>> {
    const m = this.snapshot().missions.find((x) => x.id === id);
    if (!m || m.status !== 'CLAIMED') return fail('err.notActive');
    if (!scanned.includes(m.bikeId!)) return fail('err.wrongBike', { scanned: scanned.slice(-6), bike: m.bikeId! });
    await this.append('lock.unlocked', { bikeId: m.bikeId, lock: 'SIMULATED LOCK' });
    await this.append('mission.picked_up', { missionId: id });
    return { ok: true, value: null };
  }

  async deliverMission(id: string): Promise<Result<null>> {
    const m = this.snapshot().missions.find((x) => x.id === id);
    if (!m || m.status !== 'IN_PROGRESS') return fail('err.notActive');
    await this.append('lock.locked', { bikeId: m.bikeId, pointId: m.to, lock: 'SIMULATED LOCK' });
    await this.append('mission.delivered', { missionId: id });
    this.scheduleVerify(id);
    return { ok: true, value: null };
  }

  /** Delivery verification (SIMULATED lock event + dock check), then the reward is posted. */
  private scheduleVerify(id: string) {
    this.timers.push(
      window.setTimeout(async () => {
        const m = this.snapshot().missions.find((x) => x.id === id);
        if (m?.status === 'DELIVERY_PENDING') await this.append('mission.verified', { missionId: id, check: 'lock+dock SIMULATED' });
        this.timers.push(
          window.setTimeout(async () => {
            const m2 = this.snapshot().missions.find((x) => x.id === id);
            if (m2?.status === 'VERIFIED') await this.append('reward.posted', { missionId: id, points: m2.rewardPoints });
          }, 1400),
        );
      }, 2200),
    );
  }

  private resumePending() {
    const s = this.snapshot();
    for (const m of s.missions) if (m.status === 'DELIVERY_PENDING' || m.status === 'VERIFIED') this.scheduleVerify(m.id);
  }

  async endOwnerRide() {
    const s = this.snapshot();
    if (!s.owner.onRide) return;
    const route = this.data.routes['S126-A-B-bike'];
    const fare = fareEgp(this.data.business, route.lengthM, route.kind === "launch");
    const net = Math.round(fare * (1 - POLICY.payment_fee_pct / 100) * 100) / 100;
    const share = this.data.business.owners.cash_share_of_net_ride_revenue_pct / 100;
    await this.append('owner.ride_ended', {
      bikeId: OWNER_BIKE,
      pointId: route.toId,
      ride: { id: `OR-${s.owner.rides.length + 1}`, at: clock.now(), routeId: route.id, distanceM: route.lengthM, fareEgp: fare, netEgp: net, ownerEgp: Math.round(net * share * 100) / 100 },
    });
  }

  async reset() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    await this.log.clear();
    clock.reset();
    this.seedTime = clock.seedTime();
    this.seed = makeSeed(this.data, this.seedTime);
    this.events = [];
    this.chan?.postMessage({ kind: 'reset' } satisfies Msg);
    this.changed();
  }
}
