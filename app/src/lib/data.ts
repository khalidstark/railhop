import { cumulative, lineLength, type LngLat } from './geo';

/** data_kind labels from the spec, plus the business case's own labels. */
export type DataKind = 'OBSERVED' | 'DERIVED' | 'ESTIMATED' | 'SIMULATED' | 'UNKNOWN';
export type BizLabel = 'ASSUMPTION' | 'PLAN' | 'SOURCED' | 'TERMS AGREED' | 'MODEL OUTPUT';

export interface RHPoint {
  id: string;
  stationId: string;
  station: string;
  stationAr: string;
  stationNo: number;
  kind: 'station' | 'neighbourhood' | 'demo_destination';
  lngLat: LngLat;
  method: string;
  source: string;
  dataKind: DataKind;
  /** physical docks (SIMULATED assumption, not surveyed) */
  capacity: number;
  /** part of the optimised pilot (has bikes); other points are "coming soon" */
  pilot: boolean;
  launchBikes?: number;
  walkFromStationM?: number;
  snapM?: number;
}

export interface RouteLine {
  id: string;
  mode: 'walk' | 'bike' | 'closed';
  kind: string;
  coords: LngLat[];
  cum: number[];
  lengthM: number;
  dataKind: DataKind;
  note?: string;
  fromId?: string;
  toId?: string;
}

export interface BusinessCase {
  _source: string;
  line: { stations: number; riders_per_day: number; capacity_per_day: number; utilization_pct: number; hours: string; source: string; label: string };
  network: { points: number; points_per_station: number; bikes_per_point: number; bikes: number; return_rule: string; label: string };
  fare: { first_km_egp: number; per_km_after_egp: number; example_2km_egp: number; label: string };
  unit_economics: { assumptions: string; label: string };
  owners: { platform_share_of_net_ride_revenue_pct: number; cash_share_of_net_ride_revenue_pct: number; terms: string; label: string };
}

export interface MonorailStop { station_id: string; name: string; m: number }

export interface AppData {
  points: RHPoint[];
  pointById: Record<string, RHPoint>;
  routes: Record<string, RouteLine>;
  monorail: { coords: LngLat[]; stops: MonorailStop[]; source: string };
  stations: { id: string; name: string; lngLat: LngLat; no: number }[];
  business: BusinessCase;
  pilot: { stations: string[]; points: number; bikes: number };
}

/** The GIU destination is the reference end of the real CBD→GIU path (not a surveyed gate).
 *  It is a proposed demo destination point, not one of the 44 pilot points. */
export const GIU_ID = 'GIU-DEMO';
export const CBD_ID = 'S132-A';
export const DOCKS_PER_POINT = 6;
export const GIU_DOCKS = 12;

const base = import.meta.env.BASE_URL;

async function j<T>(name: string): Promise<T> {
  const r = await fetch(`${base}data/${name}`);
  if (!r.ok) throw new Error(`data ${name}: ${r.status}`);
  return (await r.json()) as T;
}

type FC = { features: { geometry: { type: string; coordinates: any }; properties: Record<string, any> }[] };

let cache: Promise<AppData> | null = null;

export function loadData(): Promise<AppData> {
  if (!cache) cache = doLoad();
  return cache;
}

async function doLoad(): Promise<AppData> {
  const [pts, routes, mono, stations, business, launch] = await Promise.all([
    j<FC>('railhop_points.geojson'),
    j<FC>('demo_routes.geojson'),
    j<FC>('monorail_east.geojson'),
    j<FC>('stations_monorail_east.geojson'),
    j<BusinessCase>('business_case.json'),
    j<{plan: {stations: string[]; spots: number; hubs: number; bikes: number}; geography: FC}>('launch.json'),
  ]);

  const points: RHPoint[] = pts.features.map((f) => {
    const p = f.properties;
    return {
      id: p.point_id,
      stationId: p.station_id,
      station: p.station,
      stationAr: p.station_ar,
      stationNo: p.station_no,
      kind: p.kind,
      lngLat: f.geometry.coordinates as LngLat,
      method: p.method,
      source: p.source,
      dataKind: p.data_kind,
      capacity: DOCKS_PER_POINT,
      pilot: false,
      walkFromStationM: p.walk_from_station_m,
      snapM: p.snap_m,
    };
  });

  const routeMap: Record<string, RouteLine> = {};
  for (const f of routes.features) {
    const p = f.properties;
    const coords = f.geometry.coordinates as LngLat[];
    const id = p.route_id as string;
    const measured = lineLength(coords);
    routeMap[id] = {
      id,
      mode: p.mode,
      kind: p.kind,
      coords,
      cum: cumulative(coords),
      // the closure feature carries the parent trip length; use its own geometry length
      lengthM: p.kind === 'demo_closure' ? Math.round(measured) : p.length_m,
      dataKind: p.data_kind,
      note: p.note,
      fromId: p.from_id,
      toId: p.to_id,
    };
  }

  const giuEnd = routeMap['CBD-GIU-bike'].coords[routeMap['CBD-GIU-bike'].coords.length - 1];
  points.push({
    id: GIU_ID,
    stationId: 'GIU',
    station: 'German International University',
    stationAr: 'الجامعة الألمانية الدولية',
    stationNo: 0,
    kind: 'demo_destination',
    lngLat: giuEnd,
    method: 'End of the real CBD→GIU street path (GIU reference point, not a surveyed gate). Proposed demo destination point.',
    source: 'OSM street graph (demo_routes.geojson)',
    dataKind: 'DERIVED',
    capacity: GIU_DOCKS,
    pilot: true,
  });

  const run = launch.plan;
  const hubs = points.filter(p => p.kind === 'station');
  const pilotStationIds = hubs.filter(p => run.stations.includes(p.station)).map(p => p.stationId);
  for (const p of hubs) p.pilot = pilotStationIds.includes(p.stationId);
  // Keep the filmed reference trip as a separate demo destination.
  for (const f of launch.geography.features) {
    const site = f.properties;
    if (site.kind === 'hub') {
      const hub = hubs.find(p => p.stationId === site.station_id)!;
      hub.launchBikes = site.launch_bikes;
      hub.capacity = Math.max(DOCKS_PER_POINT, site.launch_bikes + 2);
    }
    if (site.kind !== 'spot') continue;
    const hub = hubs.find(p => p.stationId === site.station_id)!;
    points.push({...hub, id: site.id, kind: 'neighbourhood', pilot: true,
      station: site.zone_name, stationAr: site.zone_name, launchBikes: site.launch_bikes,
      capacity: Math.max(DOCKS_PER_POINT, site.launch_bikes + 2),
      lngLat: f.geometry.coordinates, method: site.method, source: 'Launch plan'});
  }
  for (const f of launch.geography.features) {
    const p = f.properties;
    if (p.kind !== 'route') continue;
    const [hub, spot] = p.id.split('--');
    const station = hub.replace(/-H$/, '-A');
    for (const [from, to] of [[station, spot], [spot, station]]) {
      const coords = from === station ? f.geometry.coordinates : [...f.geometry.coordinates].reverse();
      const id = from + '--' + to;
      routeMap[id] = { id, fromId: from, toId: to, mode: 'bike', kind: 'launch',
        coords, cum: cumulative(coords), lengthM: p.length_m, dataKind: 'DERIVED' };
    }
  }

  // For two spots of one station we can demonstrate a known street path via
  // the hub. Direct OD pairs in the study carry distance but no route geometry.
  const outbound = Object.values(routeMap).filter(r => r.kind === 'launch' && r.fromId?.endsWith('-A'));
  for (const first of outbound) {
    for (const second of outbound) {
      if (first.fromId !== second.fromId || first.toId === second.toId) continue;
      const from = first.toId!, to = second.toId!;
      const id = from + '--' + to;
      const coords = [...routeMap[from + '--' + first.fromId].coords, ...second.coords.slice(1)];
      routeMap[id] = {id, fromId: from, toId: to, mode: 'bike', kind: 'launch',
        coords, cum: cumulative(coords), lengthM: first.lengthM + second.lengthM,
        dataKind: 'DERIVED', note: 'Via station hub'};
    }
  }

  const m = mono.features[0];
  const stationList = stations.features.map((f) => ({
    id: f.properties.station_id as string,
    name: f.properties.name as string,
    no: f.properties.station_no as number,
    lngLat: f.geometry.coordinates as LngLat,
  }));

  return {
    points,
    pointById: Object.fromEntries(points.map((p) => [p.id, p])),
    routes: routeMap,
    monorail: { coords: m.geometry.coordinates as LngLat[], stops: m.properties.stops, source: m.properties.source },
    stations: stationList,
    business,
    pilot: { stations: pilotStationIds, points: run.spots + run.hubs, bikes: run.bikes },
  };
}

/** Billed distance: metres rounded to 0.1 km (so CBD→GIU 2,908 m bills as 2.9 km). */
export function fareKm(distanceM: number): number {
  return Math.round(distanceM / 100) / 10;
}

/** Fare from the team business case: first km flat, then per km. Label: ASSUMPTION.
 *  CBD→GIU: 10 + 4.5 × 1.9 = 18.55 EGP. */
export function fareEgp(b: BusinessCase, distanceM: number, launchRoute = false): number {
  const km = launchRoute ? distanceM / 1000 : fareKm(distanceM);
  const f = b.fare.first_km_egp + b.fare.per_km_after_egp * Math.max(0, km - 1);
  return Math.round(f * 100) / 100;
}
