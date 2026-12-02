import { CBD_ID, GIU_ID, fareEgp, type AppData, type DataKind, type RouteLine } from '../lib/data';
import { POLICY, type Snapshot } from './types';

export interface Figure {
  value: number | null;
  unit: string;
  kind: DataKind | 'ASSUMPTION';
  note: string;
}

export interface Leg {
  mode: 'walk' | 'bike' | 'shuttle' | 'wait';
  labelKey: string;
  minutes: Figure;
  distanceM?: Figure;
}

export interface TripOption {
  id: 'walk' | 'bike' | 'shuttle';
  available: boolean;
  bookable: boolean;
  route: RouteLine;
  /** original route when re-routed */
  replaced?: RouteLine;
  minutes: Figure;
  distance: Figure;
  cost: Figure;
  legs: Leg[];
  reasons: { key: string; severity: 'info' | 'warn' | 'block'; vars?: Record<string, string | number> }[];
  bikesAvailable?: Figure;
  parkingFree?: Figure;
  nextDeparture?: number;
  seatsLeft?: Figure;
  tags: string[];
}

const mins = (m: number, kmh: number) => (m / 1000 / kmh) * 60;
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Shuttle timetable (SIMULATED): every 20 min from 06:00 to 18:00 Cairo (monorail hours, SOURCED). */
export function nextShuttle(now: number): number | null {
  const cairoOffset = 2 * 3600_000;
  const local = now + cairoOffset;
  const dayStart = Math.floor(local / 86400_000) * 86400_000;
  const first = dayStart + 6 * 3600_000;
  const last = dayStart + 18 * 3600_000;
  const step = POLICY.shuttle_headway_min * 60_000;
  let t = local < first ? first : first + Math.ceil((local - first) / step) * step;
  if (t > last) return null;
  return t - cairoOffset;
}

export function planCbdToGiu(data: AppData, s: Snapshot): TripOption[] {
  const { closure, heat } = s.conditions;
  const walkBase = data.routes['CBD-GIU-walk'];
  const bikeBase = data.routes['CBD-GIU-bike'];
  const detour = data.routes['CBD-GIU-bike-detour'];
  const closureLine = data.routes['CBD-GIU-closure'];
  const from = data.pointById[CBD_ID];
  const pFrom = s.points[CBD_ID];
  const pTo = s.points[GIU_ID];

  // WALK
  const walkRoute = closure ? detour : walkBase;
  const walkMin = mins(walkRoute.lengthM, POLICY.walk_kmh);
  const walk: TripOption = {
    id: 'walk',
    available: true,
    bookable: false,
    route: walkRoute,
    replaced: closure ? walkBase : undefined,
    minutes: { value: r1(walkMin), unit: 'min', kind: 'ESTIMATED', note: 'OSM path length ÷ 4.8 km/h walking speed' },
    distance: { value: walkRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'Shortest path on the OSM street graph' },
    cost: { value: 0, unit: 'EGP', kind: 'DERIVED', note: 'Walking is free' },
    legs: [{ mode: 'walk', labelKey: 'leg.walkAll', minutes: { value: r1(walkMin), unit: 'min', kind: 'ESTIMATED', note: '4.8 km/h' }, distanceM: { value: walkRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'OSM' } }],
    reasons: [],
    tags: [],
  };
  if (closure) walk.reasons.push({ key: 'reason.walkDetour', severity: 'warn', vars: { m: detour.lengthM - walkBase.lengthM } });
  if (heat) walk.reasons.push({ key: 'reason.heatWalk', severity: 'warn', vars: { min: Math.round(walkMin) } });

  // BIKE
  const bikeRoute = closure ? detour : bikeBase;
  const rideMin = mins(bikeRoute.lengthM, POLICY.bike_kmh);
  const accessM = Math.round(from.snapM ?? 0);
  const accessMin = mins(accessM, POLICY.walk_kmh);
  const fare = fareEgp(data.business, bikeRoute.lengthM);
  const bike: TripOption = {
    id: 'bike',
    available: !heat,
    bookable: false,
    route: bikeRoute,
    replaced: closure ? bikeBase : undefined,
    minutes: { value: r1(accessMin + rideMin), unit: 'min', kind: 'ESTIMATED', note: 'walk to point + ride at 15 km/h (ASSUMED speed)' },
    distance: { value: bikeRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'Shortest path on the OSM street graph' },
    cost: { value: fare, unit: 'EGP', kind: 'ASSUMPTION', note: `${data.business.fare.first_km_egp} EGP first km + ${data.business.fare.per_km_after_egp} EGP/km after (business case, ASSUMPTION)` },
    legs: [
      { mode: 'walk', labelKey: 'leg.walkToPoint', minutes: { value: r1(accessMin), unit: 'min', kind: 'ESTIMATED', note: 'station → point A' }, distanceM: { value: accessM, unit: 'm', kind: 'DERIVED', note: 'snap distance to the street graph' } },
      { mode: 'bike', labelKey: 'leg.ride', minutes: { value: r1(rideMin), unit: 'min', kind: 'ESTIMATED', note: '15 km/h ASSUMED' }, distanceM: { value: bikeRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'OSM' } },
    ],
    reasons: [],
    bikesAvailable: { value: pFrom.available, unit: 'bikes', kind: 'SIMULATED', note: 'Demo inventory' },
    parkingFree: { value: pTo.freeDocks, unit: 'docks', kind: 'SIMULATED', note: 'Demo dock capacity' },
    tags: [],
  };
  if (closure) bike.reasons.push({ key: 'reason.closureReroute', severity: 'warn', vars: { m: detour.lengthM - bikeBase.lengthM, closed: closureLine.lengthM } });
  if (heat) bike.reasons.push({ key: 'reason.heatBike', severity: 'block' });
  if (pFrom.available === 0) {
    bike.available = false;
    bike.reasons.push({ key: 'reason.noBikes', severity: 'block' });
  } else if (pTo.freeDocks === 0) {
    bike.available = false;
    bike.reasons.push({ key: 'reason.noParking', severity: 'block' });
  }
  if (rideMin > POLICY.max_ride_minutes) {
    bike.available = false;
    bike.reasons.push({ key: 'reason.tooLong', severity: 'block' });
  }
  bike.bookable = bike.available;

  // SHUTTLE (SIMULATED schedule)
  const next = nextShuttle(s.now);
  const shuttleRoute = closure ? detour : bikeBase;
  const inVeh = mins(shuttleRoute.lengthM, POLICY.shuttle_kmh);
  const waitMin = next ? (next - s.now) / 60_000 : 0;
  const seats = next ? Math.max(0, POLICY.shuttle_seats - 3 - (Math.floor(next / 60_000) % 9)) : 0;
  const shuttle: TripOption = {
    id: 'shuttle',
    available: !!next,
    bookable: false,
    route: shuttleRoute,
    replaced: closure ? bikeBase : undefined,
    minutes: { value: r1(waitMin + inVeh), unit: 'min', kind: 'SIMULATED', note: 'wait for the next SIMULATED departure + ride at 20 km/h (ASSUMED)' },
    distance: { value: shuttleRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'Street path used as the shuttle path' },
    cost: { value: null, unit: 'EGP', kind: 'UNKNOWN', note: 'No shuttle fare in the business case; no partner agreed' },
    legs: [
      { mode: 'wait', labelKey: 'leg.wait', minutes: { value: r1(waitMin), unit: 'min', kind: 'SIMULATED', note: 'SIMULATED timetable, every 20 min' } },
      { mode: 'shuttle', labelKey: 'leg.shuttle', minutes: { value: r1(inVeh), unit: 'min', kind: 'ESTIMATED', note: '20 km/h ASSUMED' }, distanceM: { value: shuttleRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'OSM' } },
    ],
    reasons: next ? [{ key: 'reason.shuttleSim', severity: 'info' }] : [{ key: 'reason.noShuttle', severity: 'block', vars: { hours: data.business.line.hours } }],
    nextDeparture: next ?? undefined,
    seatsLeft: { value: seats, unit: 'seats', kind: 'SIMULATED', note: 'Demo seat count' },
    tags: [],
  };

  const opts = [walk, bike, shuttle];
  const avail = opts.filter((o) => o.available);
  if (avail.length) {
    const fastest = avail.reduce((a, b) => ((a.minutes.value ?? 1e9) <= (b.minutes.value ?? 1e9) ? a : b));
    fastest.tags.push('fastest');
  }
  walk.tags.push('free');
  return opts;
}
