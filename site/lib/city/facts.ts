// Facts for the city chapters, computed from the shared data (never typed in). Loaded on its
// own, so the text is complete in the still fallback too.

export const R = 6371008.8, D = Math.PI / 180;

export type CityFacts = { walkM: number; walkMin: number; bikeMin: number; isoArea15: number; isoShare: number; cells: number; cbdWalkB: number; cbdBikeB: number; cbdLineB: number };

export function ringArea(ring: number[][]) {
  const lat0 = ring[0][1] * D;
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = [ring[i][0] * D * R * Math.cos(lat0), ring[i][1] * D * R];
    const [x2, y2] = [ring[i + 1][0] * D * R * Math.cos(lat0), ring[i + 1][1] * D * R];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}
export function polyArea(g: GeoJSON.Geometry): number {
  if (g.type === "Polygon") return ringArea(g.coordinates[0]) - g.coordinates.slice(1).reduce((a, r) => a + ringArea(r), 0);
  if (g.type === "MultiPolygon") return g.coordinates.reduce((a, poly) => a + ringArea(poly[0]) - poly.slice(1).reduce((b, r) => b + ringArea(r), 0), 0);
  return 0;
}

type FC = GeoJSON.FeatureCollection;
const get = <T = FC>(u: string): Promise<T> => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

export async function loadFacts(): Promise<CityFacts> {
  const [iso, cells, routes, points] = await Promise.all([get("/data/isochrones_monorail_east.geojson"),
    get<{ lon: number[] }>("/data/demand_cells_corridor.json"), get("/data/demo_routes.geojson"), get("/data/railhop_points.geojson")]);
  const walk = routes.features.find((f) => f.properties?.route_id === "CBD-GIU-walk")!.properties!;
  const bike = routes.features.find((f) => f.properties?.route_id === "CBD-GIU-bike")?.properties;
  const a15 = polyArea(iso.features.find((f) => f.properties?.station_id === "S132" && f.properties?.band_min === 15)!.geometry) / 1e6;
  const pa = points.features.find((f) => f.properties?.point_id === "S132-A")!, pb = points.features.find((f) => f.properties?.point_id === "S132-B")!;
  const b = pb.properties!;
  const [ax, ay] = (pa.geometry as GeoJSON.Point).coordinates, [bx, by] = (pb.geometry as GeoJSON.Point).coordinates;
  const line = Math.hypot((ax - bx) * R * Math.cos(((ay + by) / 2) * D) * D, (ay - by) * R * D);
  return {
    walkM: walk.length_m, walkMin: walk.minutes, bikeMin: bike?.minutes ?? 0, isoArea15: a15, isoShare: (a15 / Math.PI) * 100,
    cells: cells.lon.length, cbdWalkB: b.walk_from_station_m, cbdBikeB: b.bike_from_station_m, cbdLineB: line,
  };
}
