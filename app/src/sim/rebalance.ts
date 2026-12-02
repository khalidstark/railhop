import { haversine } from '../lib/geo';
import type { AppData } from '../lib/data';
import type { Move, PointState } from './types';

/** Straight-line distance × road factor (ESTIMATED). Community missions only for short moves. */
export const ROAD_FACTOR = 1.3;
export const COMMUNITY_MAX_M = 5000;

/**
 * Min-cost transport between surplus and deficit points, solved as a min-cost max-flow
 * (successive shortest paths with Bellman-Ford) on the SIMULATED counts.
 * supply_i = max(0, available_i - target_i), demand_j = max(0, target_j - available_j - incoming_j).
 * Cost = estimated road distance in metres. Returns the moves and their total cost.
 */
export function solveRebalancing(data: AppData, points: Record<string, PointState>, inFlight: { to: string }[] = []) {
  const ids = Object.keys(points);
  const supply: [string, number][] = [];
  const demand: [string, number][] = [];
  const incomingMission: Record<string, number> = {};
  for (const m of inFlight) incomingMission[m.to] = (incomingMission[m.to] ?? 0) + 1;
  for (const id of ids) {
    const p = points[id];
    const s = p.available - p.target;
    const d = p.target - p.available - p.incoming - (incomingMission[id] ?? 0);
    if (s > 0) supply.push([id, s]);
    else if (d > 0) demand.push([id, d]);
  }
  if (!supply.length || !demand.length) return { moves: [] as Move[], cost: 0 };

  // graph: 0 = source, 1..S supply, S+1..S+D demand, S+D+1 sink
  const S = supply.length;
  const D = demand.length;
  const N = S + D + 2;
  const src = 0;
  const sink = N - 1;
  type E = { to: number; cap: number; cost: number; rev: number };
  const g: E[][] = Array.from({ length: N }, () => []);
  const add = (u: number, v: number, cap: number, cost: number) => {
    g[u].push({ to: v, cap, cost, rev: g[v].length });
    g[v].push({ to: u, cap: 0, cost: -cost, rev: g[u].length - 1 });
  };
  const dist: number[][] = [];
  supply.forEach(([sid, s], i) => {
    add(src, 1 + i, s, 0);
    dist[i] = [];
    demand.forEach(([did], j) => {
      const m = Math.round(haversine(data.pointById[sid].lngLat, data.pointById[did].lngLat) * ROAD_FACTOR);
      dist[i][j] = m;
      add(1 + i, 1 + S + j, 1000, m);
    });
  });
  demand.forEach(([, d], j) => add(1 + S + j, sink, d, 0));

  let total = 0;
  for (let guard = 0; guard < 500; guard++) {
    const best = new Array(N).fill(Infinity);
    const prevNode = new Array(N).fill(-1);
    const prevEdge = new Array(N).fill(-1);
    best[src] = 0;
    for (let it = 0; it < N; it++) {
      let changed = false;
      for (let u = 0; u < N; u++) {
        if (best[u] === Infinity) continue;
        g[u].forEach((e, k) => {
          if (e.cap > 0 && best[u] + e.cost < best[e.to]) {
            best[e.to] = best[u] + e.cost;
            prevNode[e.to] = u;
            prevEdge[e.to] = k;
            changed = true;
          }
        });
      }
      if (!changed) break;
    }
    if (best[sink] === Infinity) break;
    let f = Infinity;
    for (let v = sink; v !== src; v = prevNode[v]) f = Math.min(f, g[prevNode[v]][prevEdge[v]].cap);
    for (let v = sink; v !== src; v = prevNode[v]) {
      const e = g[prevNode[v]][prevEdge[v]];
      e.cap -= f;
      g[v][e.rev].cap += f;
    }
    total += f * best[sink];
  }

  const moves: Move[] = [];
  supply.forEach(([sid], i) => {
    for (const e of g[1 + i]) {
      if (e.to > S && e.to < sink) {
        const j = e.to - 1 - S;
        const flow = 1000 - e.cap;
        if (flow > 0) {
          const d = dist[i][j];
          moves.push({ from: sid, to: demand[j][0], count: flow, distanceM: d, kind: d <= COMMUNITY_MAX_M ? 'community' : 'ops_van' });
        }
      }
    }
  });
  moves.sort((a, b) => a.distanceM - b.distanceM);
  return { moves, cost: total };
}
