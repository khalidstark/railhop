import { CBD_ID, GIU_ID, fareEgp, type AppData, type DataKind, type RouteLine } from '../lib/data';
import { POLICY, type Snapshot } from './types';

export interface Figure {
  value: number | null;
  unit: string;
  kind: DataKind | 'ASSUMPTION';
  note: string;
}

export interface Leg {
  mode: 'walk' | 'bike' | 'car' | 'wait';
  labelKey: string;
  minutes: Figure;
  distanceM?: Figure;
}

export interface TripOption {
  id: 'walk' | 'bike' | 'car';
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
  priceRange?: [number, number];
  tags: string[];
}

const mins = (m: number, kmh: number) => (m / 1000 / kmh) * 60;
const r1 = (x: number) => Math.round(x * 10) / 10;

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

  // CAR (ride-hail): comparison only, never bookable
  const carRoute = closure ? detour : bikeBase;
  const drive = mins(carRoute.lengthM, POLICY.car_kmh);
  const [lo, hi] = POLICY.car_price_range_egp;
  const priceNote = `Range ${lo}–${hi} EGP, scaled from Uber's 2019 Cairo price list; no 2026 price list published`;
  const car: TripOption = {
    id: 'car',
    available: true,
    bookable: false,
    route: carRoute,
    replaced: closure ? bikeBase : undefined,
    minutes: { value: r1(POLICY.car_wait_min + drive), unit: 'min', kind: 'ESTIMATED', note: `${POLICY.car_wait_min} min wait (ASSUMED) + drive at ${POLICY.car_kmh} km/h (ASSUMED city speed)` },
    distance: { value: carRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'Same street path' },
    cost: { value: POLICY.car_price_egp, unit: 'EGP', kind: 'ESTIMATED', note: priceNote },
    priceRange: [lo, hi],
    legs: [
      { mode: 'wait', labelKey: 'leg.carWait', minutes: { value: POLICY.car_wait_min, unit: 'min', kind: 'ESTIMATED', note: 'ASSUMED pickup wait' } },
      { mode: 'car', labelKey: 'leg.drive', minutes: { value: r1(drive), unit: 'min', kind: 'ESTIMATED', note: `${POLICY.car_kmh} km/h ASSUMED` }, distanceM: { value: carRoute.lengthM, unit: 'm', kind: 'DERIVED', note: 'OSM' } },
    ],
    reasons: [{ key: 'reason.carCompare', severity: 'info' }],
    tags: [],
  };

  const opts = [walk, bike, car];
  // "Fastest" only when it is at least 1 min ahead of the next option (estimates are not that precise)
  const avail = opts.filter((o) => o.available).sort((a, b) => (a.minutes.value ?? 1e9) - (b.minutes.value ?? 1e9));
  if (avail.length === 1 || (avail.length > 1 && (avail[1].minutes.value ?? 0) - (avail[0].minutes.value ?? 0) >= 1)) avail[0].tags.push('fastest');
  walk.tags.push('free');
  if (bike.available) bike.tags.push('best');
  return opts;
}
