import { GIU_ID, CBD_ID, type AppData } from '../lib/data';
import { OWNER_BIKE, type SeedState } from './seed';
import { solveRebalancing } from './rebalance';
import {
  POLICY,
  type Bike,
  type Booking,
  type HopEntry,
  type Mission,
  type OwnerRide,
  type PointState,
  type SimEvent,
  type Snapshot,
  type Trip,
  type WalletTx,
} from './types';

export const SEED_MISSION_ID = 'M-001';

/** Seed mission: GIU campus point (surplus) → CBD station point (short), on the real CBD–GIU bike path, reversed. */
function seedMissions(data: AppData): Mission[] {
  const r = data.routes['CBD-GIU-bike'];
  return [
    {
      id: SEED_MISSION_ID,
      from: GIU_ID,
      to: CBD_ID,
      routeId: r.id,
      reversed: true,
      distanceM: r.lengthM,
      rewardPoints: POLICY.mission_reward_points,
      status: 'OPEN',
    },
  ];
}

/** Fold the event log over the deterministic seed. Pure: same seed + events + now → same snapshot. */
export function project(data: AppData, seed: SeedState, seedTime: number, events: SimEvent[], now: number): Snapshot {
  const bikes: Record<string, Bike> = {};
  for (const b of seed.bikes) bikes[b.id] = { ...b };
  const bookings: Record<string, Booking> = {};
  const trips: Record<string, Trip> = {};
  const missions: Record<string, Mission> = {};
  for (const m of seedMissions(data)) missions[m.id] = m;
  const ledger: HopEntry[] = [];
  const tx: WalletTx[] = [];
  let wallet = seed.walletEgp;
  const ownerRides: OwnerRide[] = seed.ownerHistory.map((x) => ({ ...x }));
  let ownerOnRide = true;
  let ownerRideStartedAt: number | undefined = seed.ownerRideStartedAt;
  const conditions = { closure: false, heat: false };

  for (const e of events) {
    const p = e.payload;
    switch (e.type) {
      case 'booking.confirmed': {
        bookings[p.booking.id] = { ...p.booking };
        break;
      }
      case 'booking.cancelled': {
        const b = bookings[p.bookingId];
        if (b && b.status === 'CONFIRMED') {
          b.status = 'CANCELLED';
          b.closedAt = e.at;
        }
        break;
      }
      case 'trip.started': {
        const b = bookings[p.bookingId];
        if (b) {
          b.status = 'CONSUMED';
          b.closedAt = e.at;
        }
        trips[p.trip.id] = { ...p.trip };
        const bike = bikes[p.trip.bikeId];
        if (bike) {
          bike.at = null;
          bike.status = 'riding';
        }
        break;
      }
      case 'trip.ended': {
        const t = trips[p.tripId];
        if (t) {
          t.status = 'COMPLETED';
          t.endedAt = e.at;
          t.distanceM = p.distanceM;
          t.fareEgp = p.fareEgp;
          t.durationS = p.durationS;
          const bike = bikes[t.bikeId];
          if (bike) {
            bike.at = p.pointId;
            bike.status = 'idle';
          }
        }
        break;
      }
      case 'payment.captured': {
        wallet = Math.round((wallet - p.amountEgp) * 100) / 100;
        tx.push({ id: e.id, at: e.at, amountEgp: -p.amountEgp, kind: 'fare', ref: p.tripId });
        break;
      }
      case 'wallet.topup': {
        wallet = Math.round((wallet + p.amountEgp) * 100) / 100;
        tx.push({ id: e.id, at: e.at, amountEgp: p.amountEgp, kind: 'topup' });
        break;
      }
      case 'mission.claimed': {
        const m = missions[p.missionId];
        if (m && m.status === 'OPEN') {
          m.status = 'CLAIMED';
          m.bikeId = p.bikeId;
          m.claimedAt = e.at;
          const bike = bikes[p.bikeId];
          if (bike) bike.status = 'reserved';
        }
        break;
      }
      case 'mission.picked_up': {
        const m = missions[p.missionId];
        if (m && m.status === 'CLAIMED' && m.bikeId) {
          m.status = 'IN_PROGRESS';
          m.pickedAt = e.at;
          const bike = bikes[m.bikeId];
          bike.at = null;
          bike.status = 'mission';
        }
        break;
      }
      case 'mission.delivered': {
        const m = missions[p.missionId];
        if (m && m.status === 'IN_PROGRESS' && m.bikeId) {
          m.status = 'DELIVERY_PENDING';
          m.deliveredAt = e.at;
          const bike = bikes[m.bikeId];
          bike.at = m.to;
          bike.status = 'idle';
          ledger.push({ id: `H-${m.id}`, at: e.at, points: m.rewardPoints, state: 'PENDING', reason: `mission:${m.id}` });
        }
        break;
      }
      case 'mission.verified': {
        const m = missions[p.missionId];
        if (m && m.status === 'DELIVERY_PENDING') {
          m.status = 'VERIFIED';
          m.verifiedAt = e.at;
        }
        break;
      }
      case 'reward.posted': {
        const m = missions[p.missionId];
        if (m && m.status === 'VERIFIED') {
          m.status = 'REWARD_POSTED';
          const entry = ledger.find((l) => l.id === `H-${m.id}`);
          if (entry) entry.state = 'AVAILABLE';
        }
        break;
      }
      case 'owner.ride_ended': {
        if (ownerOnRide) {
          ownerOnRide = false;
          ownerRides.unshift({ ...p.ride, status: 'SETTLED' });
          ownerRideStartedAt = undefined;
          const bike = bikes[OWNER_BIKE];
          bike.at = p.pointId;
          bike.status = 'idle';
        }
        break;
      }
      case 'conditions.set': {
        conditions.closure = !!p.closure;
        conditions.heat = !!p.heat;
        break;
      }
    }
  }

  // Derived expiry: confirmed holds past expires_at are EXPIRED (bike released).
  for (const b of Object.values(bookings)) {
    if (b.status === 'CONFIRMED' && now > b.expiresAt) {
      b.status = 'EXPIRED';
      b.closedAt = b.expiresAt;
    }
  }
  // Reserved bikes from open bookings
  for (const b of Object.values(bookings)) {
    if (b.status === 'CONFIRMED' && bikes[b.bikeId]?.status === 'idle') bikes[b.bikeId].status = 'reserved';
  }
  // Mission claims expire after 20 min if not picked up (SIMULATED policy)
  for (const m of Object.values(missions)) {
    if (m.status === 'CLAIMED' && m.claimedAt && now - m.claimedAt > 20 * 60_000) {
      if (m.bikeId && bikes[m.bikeId]?.status === 'reserved') bikes[m.bikeId].status = 'idle';
      m.status = 'OPEN';
      m.bikeId = undefined;
      m.claimedAt = undefined;
    }
  }

  // Point inventory
  const points: Record<string, PointState> = {};
  const target = data.business.network.bikes_per_point;
  for (const p of data.points) {
    points[p.id] = { id: p.id, docked: 0, available: 0, reserved: 0, incoming: 0, capacity: p.pilot ? p.capacity : 0, freeDocks: 0, target: p.pilot ? (p.launchBikes ?? target) : 0, reservable: 0, status: 'ok' };
  }
  for (const b of Object.values(bikes)) {
    if (!b.at || !points[b.at]) continue;
    const ps = points[b.at];
    ps.docked++;
    if (b.status === 'idle') ps.available++;
    else if (b.status === 'reserved') ps.reserved++;
  }
  // Parking entitlements: confirmed bookings and active trips hold a dock at their destination
  for (const b of Object.values(bookings)) if (b.status === 'CONFIRMED') points[b.to].incoming++;
  for (const t of Object.values(trips)) if (t.status === 'ACTIVE') points[t.to].incoming++;
  for (const m of Object.values(missions)) if ((m.status === 'CLAIMED' || m.status === 'IN_PROGRESS') && points[m.to]) points[m.to].incoming++;
  for (const ps of Object.values(points)) {
    ps.freeDocks = Math.max(0, ps.capacity - ps.docked - ps.incoming);
    // Peak fairness: at most floor(fraction × eligible) advance holds, keep walk-up bikes
    const eligible = ps.available + ps.reserved;
    const cap = Math.floor(POLICY.peak_reserved_fraction * eligible);
    const keepWalkup = eligible > 1 ? POLICY.min_walkup_bikes : eligible;
    ps.reservable = Math.max(0, Math.min(cap - ps.reserved, ps.available - keepWalkup));
    ps.status = ps.capacity === 0 ? 'soon' : ps.available === 0 ? 'empty' : ps.docked >= ps.capacity ? 'full' : ps.available < ps.target ? 'low' : 'ok';
  }

  const bookingList = Object.values(bookings).sort((a, b) => b.confirmedAt - a.confirmedAt);
  const tripList = Object.values(trips).sort((a, b) => b.startedAt - a.startedAt);
  const missionList = Object.values(missions);
  const activeMission = missionList.find((m) => ['CLAIMED', 'IN_PROGRESS', 'DELIVERY_PENDING'].includes(m.status));

  // Rolling weekly hold use (seconds) for the 168 h before now
  const weekAgo = now - 168 * 3600_000;
  let weeklyHoldUsedS = 0;
  for (const b of bookingList) {
    const start = Math.max(b.confirmedAt, weekAgo);
    const end = b.status === 'CONFIRMED' ? b.expiresAt : b.closedAt ?? b.expiresAt;
    if (end > start) weeklyHoldUsedS += (end - start) / 1000;
  }

  const bikeList = Object.values(bikes);
  const totals = {
    fleet: bikeList.length,
    atPoints: bikeList.filter((b) => b.at).length,
    reserved: bikeList.filter((b) => b.status === 'reserved').length,
    riding: bikeList.filter((b) => b.status === 'riding' || b.status === 'owner_ride').length,
    maintenance: bikeList.filter((b) => b.status === 'maintenance').length,
    mission: bikeList.filter((b) => b.status === 'mission').length,
  };

  const inFlight = missionList.filter((m) => m.status === 'CLAIMED' || m.status === 'IN_PROGRESS');
  const { moves, cost } = solveRebalancing(data, points, inFlight);

  const ownerSettled = ownerRides.filter((r) => r.status === 'SETTLED');
  return {
    now,
    seedTime,
    points,
    bikes: bikeList,
    bookings: bookingList,
    activeBooking: bookingList.find((b) => b.status === 'CONFIRMED'),
    trips: tripList,
    activeTrip: tripList.find((t) => t.status === 'ACTIVE' || t.status === 'END_PENDING'),
    missions: missionList,
    activeMission,
    ledger: ledger.sort((a, b) => b.at - a.at),
    hopAvailable: ledger.filter((l) => l.state === 'AVAILABLE').reduce((a, l) => a + l.points, 0),
    hopPending: ledger.filter((l) => l.state === 'PENDING').reduce((a, l) => a + l.points, 0),
    wallet: { balanceEgp: wallet, tx: tx.sort((a, b) => b.at - a.at) },
    owner: {
      bikeId: OWNER_BIKE,
      onRide: ownerOnRide,
      rideStartedAt: ownerRideStartedAt,
      rides: ownerRides.sort((a, b) => b.at - a.at),
      earnedEgp: Math.round(ownerSettled.reduce((a, r) => a + r.ownerEgp, 0) * 100) / 100,
      pendingEgp: 0,
    },
    conditions,
    feed: [...events].reverse().slice(0, 40),
    totals,
    weeklyHoldUsedS: Math.round(weeklyHoldUsedS),
    moves,
    moveCost: cost,
  };
}
