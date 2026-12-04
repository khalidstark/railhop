import type { DataKind } from '../lib/data';

/** Policy defaults from spec §4 (seed configuration for simulation, not legal/real values). */
export const POLICY = {
  max_reservation_hold_seconds: 1800,
  pickup_grace_seconds: 300,
  rolling_reservation_budget_seconds: 7200,
  max_active_vehicle_reservations: 1,
  max_active_community_missions: 1,
  peak_reserved_fraction: 0.5,
  min_walkup_bikes: 1,
  max_ride_minutes: 30,
  mission_reward_points: 150,
  walk_kmh: 4.8,
  bike_kmh: 15,
  /** Ride-hail car, shown for comparison only (never bookable). */
  car_kmh: 30,
  car_wait_min: 6,
  car_price_egp: 50,
  car_price_range_egp: [30, 80] as const,
  payment_fee_pct: 3,
} as const;

export type BikeStatus = 'idle' | 'reserved' | 'riding' | 'mission' | 'maintenance' | 'owner_ride';

export interface Bike {
  id: string;
  /** current point, or null while moving / in depot */
  at: string | null;
  status: BikeStatus;
  owner: 'operator' | 'community' | 'you';
}

export interface Booking {
  id: string;
  bikeId: string;
  from: string;
  to: string;
  routeId: string;
  distanceM: number;
  fareEgp: number;
  rideMinutes: number;
  confirmedAt: number;
  pickupTargetAt: number;
  expiresAt: number;
  status: 'CONFIRMED' | 'CONSUMED' | 'CANCELLED' | 'EXPIRED';
  parkingEntitlementId: string;
  closedAt?: number;
}

export interface Trip {
  id: string;
  bookingId: string;
  bikeId: string;
  from: string;
  to: string;
  routeId: string;
  plannedDistanceM: number;
  startedAt: number;
  endedAt?: number;
  status: 'ACTIVE' | 'END_PENDING' | 'COMPLETED';
  distanceM?: number;
  fareEgp?: number;
  durationS?: number;
}

export type MissionStatus = 'OPEN' | 'CLAIMED' | 'IN_PROGRESS' | 'DELIVERY_PENDING' | 'VERIFIED' | 'REWARD_POSTED';

export interface Mission {
  id: string;
  from: string;
  to: string;
  routeId: string;
  reversed: boolean;
  distanceM: number;
  rewardPoints: number;
  status: MissionStatus;
  bikeId?: string;
  claimedAt?: number;
  pickedAt?: number;
  deliveredAt?: number;
  verifiedAt?: number;
}

export interface HopEntry {
  id: string;
  at: number;
  points: number;
  state: 'PENDING' | 'AVAILABLE';
  reason: string;
}

export interface WalletTx {
  id: string;
  at: number;
  amountEgp: number;
  kind: 'topup' | 'fare';
  ref?: string;
}

export interface OwnerRide {
  id: string;
  at: number;
  routeId: string;
  distanceM: number;
  fareEgp: number;
  netEgp: number;
  ownerEgp: number;
  status: 'SETTLED' | 'IN_PROGRESS';
}

export interface PointState {
  id: string;
  docked: number;
  available: number;
  reserved: number;
  incoming: number;
  capacity: number;
  freeDocks: number;
  target: number;
  reservable: number;
  status: 'empty' | 'low' | 'ok' | 'full' | 'soon';
}

export interface SimEvent {
  seq?: number;
  id: string;
  type: string;
  at: number;
  data_kind: DataKind;
  payload: any;
}

export interface Move {
  from: string;
  to: string;
  count: number;
  distanceM: number;
  kind: 'community' | 'ops_van';
}

export interface Snapshot {
  now: number;
  seedTime: number;
  points: Record<string, PointState>;
  bikes: Bike[];
  bookings: Booking[];
  activeBooking?: Booking;
  trips: Trip[];
  activeTrip?: Trip;
  missions: Mission[];
  activeMission?: Mission;
  ledger: HopEntry[];
  hopAvailable: number;
  hopPending: number;
  wallet: { balanceEgp: number; tx: WalletTx[] };
  owner: { bikeId: string; onRide: boolean; rideStartedAt?: number; rides: OwnerRide[]; earnedEgp: number; pendingEgp: number };
  conditions: { closure: boolean; heat: boolean };
  feed: SimEvent[];
  totals: { fleet: number; atPoints: number; reserved: number; riding: number; maintenance: number; mission: number };
  weeklyHoldUsedS: number;
  moves: Move[];
  moveCost: number;
}
