import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import { motion } from 'motion/react';
import { AlertTriangle, Activity, Bike, Truck, Users, Wrench, Navigation, ParkingSquare, RotateCcw, FastForward } from 'lucide-react';
import { api } from '../api';
import { addBaseLayers, createMap } from '../lib/basemap';
import { GIU_ID } from '../lib/data';
import { useSim } from '../state/useSim';
import { DataTag, DemoBanner, Wordmark } from '../components/ui';
import type { PointState, SimEvent } from '../sim/types';

const color = (s: PointState) => (s.status === 'soon' ? '#B8C4CE' : s.status === 'empty' ? '#D64545' : s.status === 'full' ? '#4C85E8' : s.status === 'low' ? '#E59A2F' : '#16B8A6');
const time = (ts: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(ts);
const name = (id: string) => {
  const p = api.data.pointById[id];
  return p.kind === 'demo_destination' ? 'GIU campus (demo)' : `${p.station} · ${p.kind === 'station' ? 'A' : 'B'}`;
};

const EVENT_LABEL: Record<string, (e: SimEvent) => string> = {
  'booking.confirmed': (e) => `Booking ${e.payload.booking.id}: ${e.payload.booking.bikeId} held at ${name(e.payload.booking.from)}, dock held at ${name(e.payload.booking.to)}`,
  'booking.cancelled': (e) => `Booking ${e.payload.bookingId} cancelled`,
  'lock.unlocked': (e) => `${e.payload.bikeId} unlocked (SIMULATED LOCK)`,
  'lock.locked': (e) => `${e.payload.bikeId} locked${e.payload.pointId ? ` at ${name(e.payload.pointId)}` : ''} (SIMULATED LOCK)`,
  'trip.started': (e) => `Trip ${e.payload.trip.id} started`,
  'trip.ended': (e) => `Trip ${e.payload.tripId} returned at ${name(e.payload.pointId)} · ${e.payload.fareEgp.toFixed(2)} EGP`,
  'payment.captured': (e) => `Payment ${e.payload.amountEgp.toFixed(2)} EGP (simulated)`,
  'wallet.topup': (e) => `Wallet top-up ${e.payload.amountEgp} EGP (simulated)`,
  'mission.claimed': (e) => `Mission ${e.payload.missionId} claimed · ${e.payload.bikeId}`,
  'mission.picked_up': (e) => `Mission ${e.payload.missionId} picked up`,
  'mission.delivered': (e) => `Mission ${e.payload.missionId} delivered · verification pending`,
  'mission.verified': (e) => `Mission ${e.payload.missionId} verified (lock + dock)`,
  'reward.posted': (e) => `+${e.payload.points} HopPoints posted for ${e.payload.missionId}`,
  'owner.ride_ended': () => `Owner bike ride ended · earnings settled`,
  'conditions.set': (e) => `Conditions: closure ${e.payload.closure ? 'ON' : 'off'}, heat ${e.payload.heat ? 'ON' : 'off'} (demo scenario)`,
};

function OpsMap({ points, moves }: { points: Record<string, PointState>; moves: { from: string; to: string; count: number; kind: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<Record<string, { el: HTMLDivElement; last: string }>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const map = createMap(ref.current);
    mapRef.current = map;
    map.on('load', () => {
      addBaseLayers(map, api.data);
      map.addSource('moves', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'moves', type: 'line', source: 'moves', paint: { 'line-color': ['match', ['get', 'kind'], 'community', '#F3AC4D', '#4C85E8'], 'line-width': 3, 'line-dasharray': [2, 1.5] } });
      setLoaded(true);
    });
    return () => map.remove();
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    (map.getSource('moves') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: moves.map((m) => ({ type: 'Feature', properties: { kind: m.kind }, geometry: { type: 'LineString', coordinates: [api.data.pointById[m.from].lngLat, api.data.pointById[m.to].lngLat] } })),
    });
    for (const p of api.data.points) {
      const st = points[p.id];
      let rec = markers.current[p.id];
      if (!rec) {
        const el = document.createElement('div');
        el.className = 'rh-marker';
        new maplibregl.Marker({ element: el }).setLngLat(p.lngLat).addTo(map);
        rec = markers.current[p.id] = { el, last: '' };
      }
      const key = `${st.docked}|${st.status}`;
      if (key !== rec.last) {
        const flash = rec.last !== '';
        rec.el.innerHTML = st.status === 'soon' ? '<div class="rh-soon"></div>' : `<div class="rh-pin ${flash ? 'rh-flash' : ''}" style="--pin:${color(st)}"><span class="dot"></span><span class="n tnum">${st.docked}</span></div>`;
        rec.el.title = `${name(p.id)}: ${st.available} available, ${st.docked}/${st.capacity} docked (SIMULATED)`;
        rec.last = key;
      }
    }
  }, [points, moves, loaded]);

  return (
    <div className="absolute inset-0" dir="ltr">
      <div ref={ref} className="h-full w-full" />
    </div>
  );
}

export function Ops() {
  const s = useSim(1000);
  const [sort, setSort] = useState<'status' | 'id'>('status');
  const prev = useRef<Record<string, number>>({});
  const [flash, setFlash] = useState<Record<string, number>>({});

  useEffect(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.title = 'RAILHOP Ops';
  }, []);

  useEffect(() => {
    const f: Record<string, number> = {};
    for (const [id, p] of Object.entries(s.points)) {
      if (prev.current[id] !== undefined && prev.current[id] !== p.docked + p.available * 100) f[id] = Date.now();
      prev.current[id] = p.docked + p.available * 100;
    }
    if (Object.keys(f).length) setFlash((x) => ({ ...x, ...f }));
  }, [s.points]);

  const rows = useMemo(() => {
    const order = { empty: 0, full: 1, low: 2, ok: 3, soon: 4 };
    const list = api.data.points.filter((p) => p.pilot).map((p) => ({ p, st: s.points[p.id] }));
    return sort === 'status' ? list.sort((a, b) => order[a.st.status] - order[b.st.status] || a.p.stationNo - b.p.stationNo) : list.sort((a, b) => a.p.id.localeCompare(b.p.id));
  }, [s.points, sort]);

  const alerts = rows.filter((r) => r.st.status === 'empty' || r.st.status === 'full');
  const k = s.totals;
  const kpis = [
    { label: 'Fleet', v: k.fleet, icon: Bike, note: `${api.data.pilot.bikes} bikes in the optimised pilot` },
    { label: 'Docked at points', v: k.atPoints, icon: ParkingSquare },
    { label: 'Reserved', v: k.reserved, icon: Navigation },
    { label: 'On a ride', v: k.riding, icon: Activity },
    { label: 'On a mission', v: k.mission, icon: Users },
    { label: 'Maintenance', v: k.maintenance, icon: Wrench },
  ];

  return (
    <div className="flex min-h-full flex-col bg-cloud" data-testid="ops">
      <DemoBanner wide />
      <header className="flex flex-wrap items-center gap-4 bg-navy px-6 py-3 text-white">
        <Wordmark dark />
        <span className="rounded-md bg-white/10 px-2 py-1 text-[12px] font-bold tracking-wider">OPS · CONTROL CENTER</span>
        <div className="ms-auto flex items-center gap-3 text-[13px]">
          <span className="flex items-center gap-1.5">
            <span className="relative inline-block h-2 w-2 rounded-full bg-teal text-teal pulse-ring" /> Live from the simulated event store ({api.persistent ? 'IndexedDB' : 'memory'}) · BroadcastChannel
          </span>
          <span className="tnum rounded-lg bg-white/10 px-2 py-1 font-semibold">Demo clock {time(s.now)}</span>
          <button className="press flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/10 px-3 font-semibold hover:bg-white/15" onClick={() => api.fastForward(10 * 60_000)}>
            <FastForward className="h-4 w-4" /> +10 min
          </button>
          <button className="press flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/10 px-3 font-semibold hover:bg-white/15" onClick={() => api.reset()} data-testid="ops-reset">
            <RotateCcw className="h-4 w-4" /> Reset demo
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 px-6 pt-4 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(({ label, v, icon: Icon, note }) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-card ring-1 ring-line">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-muted">
              <Icon className="h-4 w-4" /> {label} <DataTag kind="SIMULATED" note={note} />
            </div>
            <motion.div key={v} initial={{ scale: 1.15, color: '#16B8A6' }} animate={{ scale: 1, color: '#102A43' }} className="tnum mt-1 text-[28px] font-extrabold" data-testid={`kpi-${label}`}>
              {v}
            </motion.div>
          </div>
        ))}
      </div>

      <div className="grid flex-1 gap-4 px-6 py-4 xl:grid-cols-[1fr_420px]">
        <div className="relative min-h-[460px] overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line">
          <OpsMap points={s.points} moves={s.moves} />
          <div className="absolute start-3 top-3 z-10 flex flex-wrap gap-2 rounded-xl bg-white/95 p-2 text-[11.5px] font-semibold text-navy shadow-card">
            {[
              ['#16B8A6', 'OK'],
              ['#E59A2F', 'Below target'],
              ['#D64545', 'Empty'],
              ['#4C85E8', 'Full'],
              ['#F3AC4D', '- - community move'],
              ['#B8C4CE', 'Coming soon'],
            ].map(([c, l]) => (
              <span key={l} className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} /> {l}
              </span>
            ))}
            <span>· numbers = bikes docked</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line">
            <h2 className="flex items-center gap-2 text-[14px] font-bold text-navy">
              <AlertTriangle className="h-4 w-4 text-danger" /> Alerts <span className="tnum rounded-md bg-danger/10 px-1.5 text-danger">{alerts.length}</span>
            </h2>
            <ul className="scroll-y mt-2 max-h-40 text-[13px]" data-testid="ops-alerts">
              {alerts.map(({ p, st }) => (
                <li key={p.id} className="flex items-center gap-2 border-t border-line py-1.5 first:border-0">
                  <span className="h-2 w-2 rounded-full" style={{ background: color(st) }} />
                  <span className="flex-1 truncate text-navy">{name(p.id)}</span>
                  <span className="text-[11.5px] font-bold uppercase" style={{ color: color(st) }}>
                    {st.status}
                  </span>
                  <span className="tnum text-muted">
                    {st.docked}/{st.capacity}
                  </span>
                </li>
              ))}
              {alerts.length === 0 && <li className="text-muted">No empty or full points</li>}
            </ul>
          </section>

          <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line">
            <h2 className="flex items-center gap-2 text-[14px] font-bold text-navy">
              <Truck className="h-4 w-4 text-sky" /> Rebalancing proposal <DataTag kind="SIMULATED" note="Min-cost transport (successive shortest paths) between surplus and deficit points on the simulated counts; cost = straight-line × 1.3 (ESTIMATED road factor). Target = 3 bikes/point (business case PLAN)." />
            </h2>
            <p className="tnum mt-1 text-[12px] text-muted">
              {s.moves.reduce((a, m) => a + m.count, 0)} bikes · total {(s.moveCost / 1000).toFixed(1)} km · community ≤ 5 km, otherwise ops van
            </p>
            <ul className="scroll-y mt-2 max-h-48 text-[13px]" data-testid="ops-moves">
              {s.moves.map((m, i) => (
                <li key={i} className="flex items-center gap-2 border-t border-line py-1.5 first:border-0">
                  {m.kind === 'community' ? <Users className="h-4 w-4 text-amber" /> : <Truck className="h-4 w-4 text-sky" />}
                  <span className="flex-1 truncate text-navy">
                    {name(m.from)} → {name(m.to)}
                  </span>
                  <span className="tnum font-bold text-navy">×{m.count}</span>
                  <span className="tnum w-16 text-end text-muted">{(m.distanceM / 1000).toFixed(1)} km</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line">
            <h2 className="flex items-center gap-2 text-[14px] font-bold text-navy">
              <Users className="h-4 w-4 text-amber" /> Missions
            </h2>
            {s.missions.map((m) => (
              <div key={m.id} className="mt-2 flex items-center gap-2 text-[13px]" data-testid="ops-mission">
                <span className="font-bold text-navy">{m.id}</span>
                <span className="flex-1 truncate text-navy">
                  {name(m.from)} → {name(m.to)}
                </span>
                <span className="rounded-md bg-cloud px-2 py-0.5 text-[11px] font-bold text-navy">{m.status}</span>
                <span className="tnum font-bold text-amber">+{m.rewardPoints}</span>
              </div>
            ))}
          </section>

          <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line">
            <h2 className="flex items-center gap-2 text-[14px] font-bold text-navy">
              <Activity className="h-4 w-4 text-teal" /> Event feed
            </h2>
            <ul className="scroll-y mt-2 max-h-52 text-[12.5px]" data-testid="ops-feed">
              {s.feed.map((e) => (
                <motion.li key={e.id} initial={{ opacity: 0, x: -8, backgroundColor: 'rgba(22,184,166,.15)' }} animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(22,184,166,0)' }} transition={{ duration: 1.2 }} className="flex gap-2 border-t border-line py-1.5 first:border-0">
                  <span className="tnum shrink-0 text-muted">{time(e.at)}</span>
                  <span className="text-navy">{EVENT_LABEL[e.type]?.(e) ?? e.type}</span>
                </motion.li>
              ))}
              {s.feed.length === 0 && <li className="text-muted">No events yet. Book and return a bike in the app (another tab) to see live updates.</li>}
            </ul>
          </section>
        </div>
      </div>

      <section className="mx-6 mb-6 overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line">
        <div className="flex items-center gap-3 px-4 py-3">
          <h2 className="text-[14px] font-bold text-navy">Pilot inventory · {api.data.pilot.points} points at {api.data.pilot.stations.length} stations</h2>
          <DataTag kind="SIMULATED" note="Each bike is counted exactly once: docked, reserved, riding, on a mission or in maintenance" />
          <div className="ms-auto flex gap-1 text-[12px]">
            {(['status', 'id'] as const).map((k2) => (
              <button key={k2} onClick={() => setSort(k2)} className={`press min-h-[36px] rounded-lg px-3 font-semibold ${sort === k2 ? 'bg-navy text-white' : 'bg-cloud text-navy'}`}>
                Sort by {k2}
              </button>
            ))}
          </div>
        </div>
        <div className="scroll-y max-h-[420px]">
          <table className="w-full text-[13px]" data-testid="ops-table">
            <thead className="sticky top-0 bg-cloud text-[11.5px] uppercase tracking-wide text-muted">
              <tr>
                {['Point', 'Station', 'Kind', 'Available', 'Reserved', 'Docked', 'Incoming', 'Free docks', 'Target', 'Status'].map((h) => (
                  <th key={h} className="px-4 py-2 text-start font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, st }) => (
                <tr key={p.id} className={`tnum border-t border-line ${flash[p.id] && Date.now() - flash[p.id] < 4000 ? 'bg-amber/20 transition-colors' : ''}`} data-testid={`row-${p.id}`}>
                  <td className="px-4 py-1.5 font-semibold text-navy">{p.id}</td>
                  <td className="px-4 py-1.5 text-navy">{p.id === GIU_ID ? 'GIU campus (demo destination)' : p.station}</td>
                  <td className="px-4 py-1.5 text-muted">{p.kind}</td>
                  <td className="px-4 py-1.5 font-bold text-navy" data-testid={`avail-${p.id}`}>
                    {st.available}
                  </td>
                  <td className="px-4 py-1.5">{st.reserved}</td>
                  <td className="px-4 py-1.5" data-testid={`docked-${p.id}`}>
                    {st.docked}/{st.capacity}
                  </td>
                  <td className="px-4 py-1.5">{st.incoming}</td>
                  <td className="px-4 py-1.5">{st.freeDocks}</td>
                  <td className="px-4 py-1.5 text-muted">{st.target}</td>
                  <td className="px-4 py-1.5">
                    <span className="rounded-md px-2 py-0.5 text-[11px] font-bold uppercase text-white" style={{ background: color(st) }}>
                      {st.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
