// The map stage of the story (from Egypt down to the street): MapLibre over Esri World Imagery
// (sharp at every zoom), real GlobalBuildingAtlas buildings, and the 3D language of the RAILHOP
// GIS map: hexagon demand pillars, isochrone bands rippling out, pulsing stations, flowing
// dashed links, spot posts, and a three.js layer with the monorail on its OSM track and a
// student walking the real street network. The story position `p` (one unit per chapter of
// the story section) drives the camera and every layer. Created once and kept alive.

import * as maplibregl from "maplibre-gl";
import { MercatorCoordinate, type Map as MlMap, type CustomLayerInterface, type GeoJSONSource } from "maplibre-gl";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { asset } from "../assets";
import { lerp, smooth } from "../orbit/geo3";
import { R, D } from "./facts";
import { reducedMotion } from "../motion";

type LngLat = [number, number];
type FC = GeoJSON.FeatureCollection;
type XY = { x: number; y: number; on: boolean };

export type StageInfo = {
  walker: XY & { sec: number; m: number };
  from: XY; to: XY;
  points: number;
  line: XY; walkAB: XY; bikeAB: XY;
};

export type MapStage = {
  setProgress: (p: number) => void;
  setActive: (a: boolean) => void;
  onFrame: (cb: (i: StageInfo) => void) => void;
  ready: Promise<void>;
  dispose: () => void;
};

// Story chapters (index into the story section's [data-ch] list)
export const CH = { hero: 0, egypt: 1, line: 2, video: 3, train: 4, walk: 5, catch: 6, demand: 7, streets: 8, points: 9 } as const;

const CBD: LngLat = [31.6891649, 30.0172912];
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const TEAL = "#16B8A6", SKY = "#4C85E8", AMBER = "#F3AC4D", NAVY = "#102A43";
const DEMAND_M = 6;            // pillar metres per unit of demand weight
const WALK_M_PER_MIN = 2908 / 36.4; // the route's own pace (4.8 km/h)

const getJSON = <T = FC>(u: string): Promise<T> => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---- geometry helpers ---------------------------------------------------------------------
const mPerDegLon = (lat: number) => R * Math.cos(lat * D) * D;
function circle(center: LngLat, radiusM: number, n = 128): GeoJSON.Feature<GeoJSON.Polygon> {
  const ring: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    ring.push([center[0] + (radiusM * Math.cos(a)) / mPerDegLon(center[1]), center[1] + (radiusM * Math.sin(a)) / (R * D)]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}
function hexagon(lon: number, lat: number, rM: number): number[][][] {
  const ring: number[][] = [];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; ring.push([lon + (rM * Math.cos(a)) / mPerDegLon(lat), lat + (rM * Math.sin(a)) / (R * D)]); }
  return [ring];
}
/** Chaikin smoothing, for display only (areas are computed on the raw polygons). */
function chaikin(ring: number[][], it = 2): number[][] {
  let r = ring;
  for (let k = 0; k < it; k++) {
    const out: number[][] = [];
    for (let i = 0; i < r.length - 1; i++) {
      const [a, b] = [r[i], r[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(out[0]);
    r = out;
  }
  return r;
}
function smoothGeom(g: GeoJSON.Geometry): GeoJSON.Geometry {
  if (g.type === "Polygon") return { type: "Polygon", coordinates: g.coordinates.map((r) => chaikin(r)) };
  if (g.type === "MultiPolygon") return { type: "MultiPolygon", coordinates: g.coordinates.map((p) => p.map((r) => chaikin(r))) };
  return g;
}
const distM = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * mPerDegLon((a[1] + b[1]) / 2), (a[1] - b[1]) * R * D);

/** A polyline in local metres with cumulative lengths, for placing things along it. */
class Path {
  pts: THREE.Vector3[]; cum: number[]; total: number; ll: LngLat[];
  constructor(coords: LngLat[], toLocal: (c: LngLat) => THREE.Vector3) {
    this.ll = coords;
    this.pts = coords.map(toLocal);
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.total = this.cum[this.cum.length - 1];
  }
  at(s: number, out = new THREE.Vector3()) {
    s = clamp(s, 0, this.total);
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
    const t = (s - this.cum[lo]) / (this.cum[hi] - this.cum[lo] || 1);
    const a = this.pts[lo], b = this.pts[hi], la = this.ll[lo], lb = this.ll[hi];
    out.copy(a).lerp(b, t);
    return { pos: out, heading: Math.atan2(b.y - a.y, b.x - a.x), ll: [lerp(la[0], lb[0], t), lerp(la[1], lb[1], t)] as LngLat };
  }
  slice(s: number): LngLat[] {
    const out: LngLat[] = [this.ll[0]];
    for (let i = 1; i < this.cum.length && this.cum[i] < s; i++) out.push(this.ll[i]);
    if (s > 0) out.push(this.at(s).ll);
    return out;
  }
}

// ---- models --------------------------------------------------------------------------------
// The generated GLBs are meshopt-compressed with quantised attributes; inside MapLibre's GL
// context those render broken (as found in the GIS map), so they become plain floats at load.
function dequantise(g: THREE.BufferGeometry) {
  for (const key of Object.keys(g.attributes)) {
    const at = g.attributes[key] as THREE.BufferAttribute;
    if (at.array instanceof Float32Array && !at.normalized) continue;
    const out = new Float32Array(at.count * at.itemSize);
    for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) out[i * at.itemSize + c] = at.getComponent(i, c);
    g.setAttribute(key, new THREE.BufferAttribute(out, at.itemSize));
  }
}
async function loadGlb(url: string | null): Promise<GLTF | null> {
  if (!url) return null;
  try {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) dequantise(m.geometry); });
    return g;
  } catch { return null; }
}
/** Centres a Y-up model on its footprint, scales it to `size` (length or height), and turns it Z-up. */
function fit(o: THREE.Object3D, size: number, by: "length" | "height") {
  const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / (by === "height" ? s.y : Math.max(s.x, s.z));
  o.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  o.scale.setScalar(k);
  const g = new THREE.Group(); g.add(o);
  const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(g);
  return up;
}
function fallbackCar(len: number) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(len, 3.2, 3.6), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.4 }));
  body.position.y = 1.8;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(len * 1.004, 0.5, 3.64), new THREE.MeshStandardMaterial({ color: 0x16b8a6, emissive: 0x16b8a6, emissiveIntensity: 0.4 }));
  stripe.position.y = 1.2;
  g.add(body, stripe);
  const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(g);
  return up;
}
function fallbackPerson() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3ac4d, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 4, 10), mat); body.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat); head.position.y = 1.62;
  g.add(body, head);
  const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(g);
  return up;
}

// ---- the stage ------------------------------------------------------------------------------
export function createMapStage(container: HTMLElement): MapStage {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const still = reducedMotion();
  const map: MlMap = new maplibregl.Map({
    container, interactive: false, attributionControl: { compact: true }, fadeDuration: 0, maxTileCacheSize: 800,
    pixelRatio: Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75), maxPitch: 78,
    canvasContextAttributes: { antialias: true, powerPreference: "high-performance" },
    center: [31.2, 27.6], zoom: 4.6, pitch: 0, bearing: 0,
    style: {
      version: 8,
      sources: {
        sat: { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
        bld: { type: "vector", tiles: [`${location.origin}/tiles/buildings/{z}/{x}/{y}.pbf`], minzoom: 12, maxzoom: 14,
          bounds: [30.8048, 29.8401, 31.8569, 30.3524], attribution: "Buildings: GlobalBuildingAtlas (TUM)" },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#15283b" } },
        { id: "sat", type: "raster", source: "sat", paint: { "raster-saturation": -0.25, "raster-brightness-max": 0.78, "raster-contrast": 0.05, "raster-fade-duration": 250 } },
      ],
    },
  });
  if (process.env.NODE_ENV !== "production") (window as unknown as { __map: MlMap }).__map = map;
  const dbg = (window as unknown as { __stage?: object });

  let styled = false, disposed = false, active = true, prewarming = false;
  let target = 0, p = 0, raf = 0, last = performance.now(), time = 0;
  let frameCb: ((i: StageInfo) => void) | null = null;
  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => { resolveReady = r; });

  // Local frame in metres from CBD station: x east, y SOUTH (mercator's own direction), z up.
  // The root group mirrors y, which together with the map's mirrored projection keeps triangle
  // winding and lighting right (the GIS map's trick).
  const O = MercatorCoordinate.fromLngLat(CBD, 0), S = O.meterInMercatorCoordinateUnits();
  const toLocal = (c: LngLat) => { const m = MercatorCoordinate.fromLngLat(c, 0); return new THREE.Vector3((m.x - O.x) / S, (m.y - O.y) / S, 0); };
  const modelM = new THREE.Matrix4().makeTranslation(O.x, O.y, O.z).scale(new THREE.Vector3(S, -S, S));

  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.7));
  const sunL = new THREE.DirectionalLight(0xffffff, 1.7); sunL.position.set(-60, 80, 120); scene.add(sunL);
  const root = new THREE.Group(); root.scale.set(1, -1, 1); scene.add(root);
  let renderer: THREE.WebGLRenderer | null = null;
  let track: Path | null = null, walk: Path | null = null, cbdM = 0, trackTotal = 1;
  const cars: THREE.Object3D[] = [];
  let walker: THREE.Group | null = null, walkerBody: THREE.Object3D | null = null;
  const CAR_LEN = 13, PERSON = 1.75;
  let A: LngLat = CBD, B: LngLat = CBD, abWalk: Path | null = null, abBike: Path | null = null;

  const layer: CustomLayerInterface = {
    id: "three", type: "custom", renderingMode: "3d",
    onAdd: (_m, gl) => {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true });
      renderer.autoClear = false;
    },
    render: (_gl, args) => {
      if (!renderer) return;
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(modelM);
      renderer.resetState();
      renderer.render(scene, camera);
    },
  };

  const data = Promise.all([
    getJSON("/data/monorail_east.geojson"), getJSON("/data/stations_monorail_east.geojson"), getJSON("/data/isochrones_monorail_east.geojson"),
    getJSON<{ lon: number[]; lat: number[]; w: number[] }>("/data/demand_cells_corridor.json"), getJSON("/data/demo_routes.geojson"), getJSON("/data/railhop_points.geojson"),
    getJSON<{ runs: { Base: { C_optimised_pilot: { stations: string[] } } }; stations: { station_id: string; name: string }[] }>("/data/pilot_optimisation_with_giu.json").catch(() => null),
  ]);

  map.on("load", async () => {
    const [mono, stations, iso, cells, routes, points, opt] = await data;
    // The pilot's stations (base case, CBD forced open and paired with the GIU campus): their
    // points rise gold, the rest stay dim. CBD's own neighbourhood point gives way to GIU.
    const pilotIds = new Set(opt ? opt.stations.filter((s) => opt.runs.Base.C_optimised_pilot.stations.includes(s.name)).map((s) => s.station_id) : []);
    if (disposed) return;
    const trackF = mono.features[0] as GeoJSON.Feature<GeoJSON.LineString, { length_m: number; stops: { station_id: string; m: number }[] }>;
    track = new Path(trackF.geometry.coordinates as LngLat[], toLocal);
    trackTotal = track.total;
    cbdM = (trackF.properties.stops.find((s) => s.station_id === "S132")?.m ?? 44537) * (track.total / trackF.properties.length_m);
    const route = (id: string) => routes.features.find((f) => f.properties?.route_id === id) as GeoJSON.Feature<GeoJSON.LineString> | undefined;
    const walkF = route("CBD-GIU-walk")!;
    walk = new Path(walkF.geometry.coordinates as LngLat[], toLocal);
    const pa = points.features.find((f) => f.properties?.point_id === "S132-A")!, pb = points.features.find((f) => f.properties?.point_id === "S132-B")!;
    A = (pa.geometry as GeoJSON.Point).coordinates as LngLat; B = (pb.geometry as GeoJSON.Point).coordinates as LngLat;
    const wAB = route("S132-A-B-walk"), bAB = route("S132-A-B-bike");
    if (wAB) abWalk = new Path(wAB.geometry.coordinates as LngLat[], toLocal);
    if (bAB) abBike = new Path(bAB.geometry.coordinates as LngLat[], toLocal);

    // Hatch for the parts of the 1 km circle nobody reaches on foot
    {
      const c = document.createElement("canvas"); c.width = c.height = 16;
      const g = c.getContext("2d")!; g.strokeStyle = "rgba(243,172,77,0.95)"; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-4, 20); g.lineTo(20, -4); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke();
      map.addImage("hatch", { width: 16, height: 16, data: new Uint8Array(g.getImageData(0, 0, 16, 16).data.buffer) });
    }

    const order = [...points.features].sort((a, b) => (a.properties!.station_no - b.properties!.station_no) || (a.properties!.kind === "station" ? -1 : 1));
    const posts: FC = { type: "FeatureCollection", features: order.map((f, i) => {
      const [x, y] = (f.geometry as GeoJSON.Point).coordinates;
      const pilot = pilotIds.has(f.properties!.station_id) && f.properties!.point_id !== "S132-B";
      return { type: "Feature", properties: { order: i, kind: f.properties!.kind, pilot }, geometry: { type: "Polygon", coordinates: hexagon(x, y, 260) } };
    }) };
    // The GIU campus point: the end of the real CBD → GIU walking route.
    const giuEnd = (routes.features.find((f) => f.properties?.route_id === "CBD-GIU-walk")!.geometry as GeoJSON.LineString).coordinates.slice(-1)[0] as LngLat;
    const giuOrder = order.findIndex((f) => f.properties!.point_id === "S132-B");
    if (pilotIds.has("S132")) posts.features.push({ type: "Feature", properties: { order: giuOrder, kind: "neighbourhood", pilot: true }, geometry: { type: "Polygon", coordinates: hexagon(giuEnd[0], giuEnd[1], 260) } });
    const pillars: FC = { type: "FeatureCollection", features: cells.lon.map((x, i) => ({ type: "Feature", properties: { w: cells.w[i] }, geometry: { type: "Polygon", coordinates: hexagon(x, cells.lat[i], 42) } })) };
    const isoCbd = iso.features.filter((f) => f.properties?.station_id === "S132").map((f) => ({ ...f, geometry: smoothGeom(f.geometry) }))
      .sort((a, b) => b.properties!.band_min - a.properties!.band_min);
    const empty: GeoJSON.Feature = { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } };

    map.addSource("track", { type: "geojson", data: mono });
    map.addSource("stations", { type: "geojson", data: stations });
    map.addSource("iso", { type: "geojson", data: { type: "FeatureCollection", features: isoCbd } });
    map.addSource("circle", { type: "geojson", data: circle(CBD, 1000) });
    {
      // The part of the 1 km circle outside the 15-minute walk: the circle with the band cut out.
      // Band vertices beyond the circle are pulled onto it, which is exact enough for display.
      const outer = circle(CBD, 1000).geometry.coordinates[0];
      const b15 = isoCbd.find((f) => f.properties!.band_min === 15)!.geometry;
      const parts = b15.type === "Polygon" ? [b15.coordinates] : b15.type === "MultiPolygon" ? b15.coordinates : [];
      const kx = mPerDegLon(CBD[1]), ky = R * D;
      const holes = parts.map((poly) => poly[0].map(([x, y]) => {
        const dx = (x - CBD[0]) * kx, dy = (y - CBD[1]) * ky, d = Math.hypot(dx, dy), f = d > 995 ? 995 / d : 1;
        return [CBD[0] + (dx * f) / kx, CBD[1] + (dy * f) / ky];
      }));
      map.addSource("unreach", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [outer, ...holes] } } });
    }
    map.addSource("pillars", { type: "geojson", data: pillars });
    map.addSource("posts", { type: "geojson", data: posts });
    map.addSource("pilotPts", { type: "geojson", data: { type: "FeatureCollection", features: [
      ...order.filter((f) => pilotIds.has(f.properties!.station_id) && f.properties!.point_id !== "S132-B"),
      ...(pilotIds.has("S132") ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: giuEnd } } as GeoJSON.Feature] : []),
    ] } });
    map.addSource("walkAll", { type: "geojson", data: walkF });
    map.addSource("walkDone", { type: "geojson", data: empty });
    map.addSource("abLine", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [A, B] } } });
    map.addSource("abWalk", { type: "geojson", data: empty });
    map.addSource("abBike", { type: "geojson", data: empty });

    // Catchment: hatched circle under the stepped isochrone "cake"
    map.addLayer({ id: "iso-line", type: "line", source: "iso", layout: { "line-join": "round" }, paint: { "line-color": "#7ff3e4", "line-width": 2.5, "line-blur": 1.5, "line-opacity": 0 } });
    // Streets chapter
    map.addLayer({ id: "ab-line", type: "line", source: "abLine", layout: { "line-cap": "round" }, paint: { "line-color": "#ffffff", "line-width": 3, "line-dasharray": [1, 1.4], "line-opacity": 0 } });
    map.addLayer({ id: "ab-walk", type: "line", source: "abWalk", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": AMBER, "line-width": 5, "line-opacity": 0 } });
    map.addLayer({ id: "ab-bike", type: "line", source: "abBike", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": TEAL, "line-width": 6, "line-opacity": 0 } });
    // Walk
    map.addLayer({ id: "walk-all", type: "line", source: "walkAll", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 3, "line-dasharray": [0.6, 1.6], "line-opacity": 0 } });
    map.addLayer({ id: "walk-done", type: "line", source: "walkDone", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": AMBER, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3, 17, 8], "line-opacity": 0 } });
    // Track
    map.addLayer({ id: "track-glow", type: "line", source: "track", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": TEAL, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 6, 10, 12, 14, 6], "line-blur": 6, "line-opacity": 0 } });
    map.addLayer({ id: "track", type: "line", source: "track", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#d8fff9", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2, 10, 3.5, 15, 2], "line-opacity": 0 } });
    // 3D: isochrone cake, buildings, demand pillars, spot posts
    map.addLayer({ id: "iso-ext", type: "fill-extrusion", source: "iso", filter: ["<", ["get", "band_min"], 25], paint: {
      "fill-extrusion-color": ["match", ["get", "band_min"], 5, "#0E9C8C", 10, "#2CC2B0", "#8FE3D8"],
      "fill-extrusion-height": 0, "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.7,
    } });
    map.addLayer({ id: "circle-hatch", type: "fill", source: "unreach", paint: { "fill-pattern": "hatch", "fill-opacity": 0 } });
    map.addLayer({ id: "circle-line", type: "line", source: "circle", paint: { "line-color": AMBER, "line-width": 3.5, "line-dasharray": [2, 1.4], "line-opacity": 0 } });
    map.addLayer({ id: "bld", type: "fill-extrusion", source: "bld", "source-layer": "buildings", minzoom: 12, paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["get", "h"], 3, "#d9dfe6", 20, "#c3ccd6", 60, "#aab6c4"],
      "fill-extrusion-height": ["get", "h"], "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.9, "fill-extrusion-vertical-gradient": true,
    } });
    map.addLayer({ id: "pillars", type: "fill-extrusion", source: "pillars", paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["get", "w"], 0, "#4C85E8", 8, "#16B8A6", 40, "#F3AC4D", 120, "#FFE7B8"],
      "fill-extrusion-height": 0, "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.95,
    } });
    map.addLayer({ id: "posts", type: "fill-extrusion", source: "posts", paint: {
      "fill-extrusion-color": ["case", ["get", "pilot"], AMBER, ["match", ["get", "kind"], "station", "#9fd9d1", "#a9bfe6"]], "fill-extrusion-height": 0, "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.95,
    } });
    map.addSource("trainDot", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: CBD } } });
    map.addLayer({ id: "train-halo", type: "circle", source: "trainDot", paint: { "circle-radius": 16, "circle-color": AMBER, "circle-blur": 0.8, "circle-opacity": 0 } });
    map.addLayer({ id: "train-core", type: "circle", source: "trainDot", paint: { "circle-radius": 6, "circle-color": "#ffffff", "circle-stroke-color": AMBER, "circle-stroke-width": 3, "circle-opacity": 0, "circle-stroke-opacity": 0 } });
    map.addLayer(layer);
    map.addLayer({ id: "pilot-rings", type: "circle", source: "pilotPts", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 9, 12, 16], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": AMBER, "circle-stroke-width": 3, "circle-stroke-opacity": 0, "circle-pitch-alignment": "map",
    } });
    map.addLayer({ id: "stations-pulse", type: "circle", source: "stations", paint: { "circle-radius": 8, "circle-color": TEAL, "circle-opacity": 0, "circle-pitch-alignment": "map" } });
    map.addLayer({ id: "stations", type: "circle", source: "stations", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2.5, 10, 5, 14, 7, 15.2, 6, 16, 0], "circle-color": "#ffffff",
      "circle-stroke-color": NAVY, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 15.2, 2, 16, 0], "circle-opacity": 0, "circle-stroke-opacity": 0,
    } });
    styled = true;

    // ---- 3D: guideway, piers, train, student ----
    const BEAM_Z = 12, BEAM_H = 2.4, BEAM_W = 5;
    const segs = track.pts.length - 1;
    const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.7 }), segs);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), sc = new THREE.Vector3(), mid = new THREE.Vector3();
    for (let i = 0; i < segs; i++) {
      const a = track.pts[i], b = track.pts[i + 1];
      mid.copy(a).add(b).multiplyScalar(0.5); mid.z = BEAM_Z - BEAM_H / 2;
      q.setFromAxisAngle(Z, Math.atan2(b.y - a.y, b.x - a.x));
      m4.compose(mid, q, sc.set(a.distanceTo(b) + 0.6, BEAM_W, BEAM_H)); beam.setMatrixAt(i, m4);
    }
    const nPier = Math.floor(track.total / 45);
    const piers = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.4, 1, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfd8e2, roughness: 0.8 }), nPier);
    for (let i = 0; i < nPier; i++) {
      const { pos } = track.at(i * 45 + 20, new THREE.Vector3());
      m4.compose(pos.setZ((BEAM_Z - BEAM_H) / 2), q.identity(), sc.set(1, 1, BEAM_Z - BEAM_H)); piers.setMatrixAt(i, m4);
    }
    const plat = new THREE.Group();
    {
      const { pos, heading } = track.at(cbdM, new THREE.Vector3());
      const pm = new THREE.MeshStandardMaterial({ color: 0x16b8a6, roughness: 0.4, emissive: 0x0b5c53, emissiveIntensity: 0.4 });
      [-1, 1].forEach((side) => { const b = new THREE.Mesh(new THREE.BoxGeometry(110, 6, 1.4), pm); b.position.set(0, side * 9, 0); plat.add(b); });
      plat.position.set(pos.x, pos.y, BEAM_Z - 1); plat.rotation.z = heading;
    }
    root.add(beam, piers, plat);

    const [monoUrl, walkUrl, personUrl] = await Promise.all([asset("models/monorail.glb"), asset("models/pedestrian_walk.glb"), asset("models/pedestrian.glb")]);
    const [monoG, walkG] = await Promise.all([loadGlb(monoUrl), loadGlb(walkUrl ?? personUrl)]);
    if (disposed) return;
    for (let i = 0; i < 3; i++) {
      const car = monoG ? fit(SkeletonUtils.clone(monoG.scene), CAR_LEN, "length") : fallbackCar(CAR_LEN);
      car.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material) { const mt = m.material as THREE.MeshStandardMaterial; if (mt.emissive) { mt.emissive = new THREE.Color(0x16b8a6); mt.emissiveIntensity = 0.25; } } });
      const holder = new THREE.Group(); holder.add(car); root.add(holder); cars.push(holder);
    }
    walkerBody = walkG ? fit(walkG.scene, PERSON, "height") : fallbackPerson();
    walker = new THREE.Group(); walker.add(walkerBody);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.4, 40), new THREE.MeshBasicMaterial({ color: 0xf3ac4d, transparent: true, opacity: 0.9, depthWrite: false }));
    halo.position.z = 0.05; walker.add(halo);
    root.add(walker);
    resolveReady();
    if (process.env.NODE_ENV !== "production") dbg.__stage = { cars, root, walker, get renderer() { return renderer; } };
    key = "";
    if (target < 1.2 && !still) prewarm();
  });

  // Fill the tile cache for every chapter view while the globe is still on screen, so the
  // map never shows empty ground when the reader arrives (or scrolls back).
  async function prewarm() {
    prewarming = true;
    const idle = () => new Promise<void>((r) => { const t = setTimeout(r, 5000); map.once("idle", () => { clearTimeout(t); r(); }); });
    for (const x of [CH.line, CH.train, CH.walk + 0.6, CH.catch, CH.demand, CH.streets, CH.points]) {
      if (disposed || target >= 1.2) break;
      const l = blend(x); map.jumpTo({ center: l.c, zoom: l.z, pitch: l.pitch, bearing: l.bearing, padding: padding() });
      await idle();
    }
    prewarming = false; key = "";
  }

  // ---- camera keyframes -----------------------------------------------------------------------
  type Ops = { sat: number; track: number; stations: number; pulse: number; bld: number; walk: number; iso: number; circle: number; pillars: number; posts: number; ab: number };
  type Look = { c: LngLat; z: number; pitch: number; bearing: number; op: Ops };
  const OP0: Ops = { sat: 1, track: 0, stations: 0, pulse: 0, bld: 0, walk: 0, iso: 0, circle: 0, pillars: 0, posts: 0, ab: 0 };
  const op = (o: Partial<Ops>): Ops => ({ ...OP0, ...o });
  const walkFrac = (x: number) => smooth(CH.walk - 0.55, CH.walk + 0.5, x);
  const catchMin = (x: number) => 25 * smooth(CH.catch - 0.5, CH.catch + 0.45, x); // minutes walked in the catchment chapter
  const corridor: LngLat = [31.56, 30.035];
  const keyAt = (i: number, x: number): Look => {
    switch (i) {
      case CH.hero: case CH.egypt: return { c: [31.25, 28.2], z: 4.9, pitch: 0, bearing: 0, op: op({ track: 1, stations: 0.6 }) };
      case CH.line: return { c: corridor, z: 10.2, pitch: 42, bearing: -14, op: op({ track: 1, stations: 1, pulse: 1, bld: 0.6 }) };
      case CH.video: case CH.train: {
        const at = track ? track.at(cbdM - 230).ll : CBD;
        return { c: at, z: 16.35, pitch: 66, bearing: -64, op: op({ bld: 1, stations: 1, track: 0.3 }) };
      }
      case CH.walk: {
        const f = walkFrac(x), w = walk ? walk.at(walk.total * f).ll : CBD, e = smooth(0.55, 1, f);
        return { c: [lerp(w[0], 31.6955, e), lerp(w[1], 30.0108, e)], z: lerp(16.7, 14.9, smooth(0.5, 1, f)), pitch: lerp(60, 52, f), bearing: lerp(-40, -10, f), op: op({ bld: 1, walk: 1, stations: 1 }) };
      }
      case CH.catch: {
        // Low and close, circling the station as the student walks out and the bands grow.
        const t = smooth(CH.catch - 0.6, CH.catch + 0.6, x), m = catchMin(x);
        const w = walk ? walk.at(Math.min(walk.total, m * WALK_M_PER_MIN)).ll : CBD;
        return { c: [lerp(CBD[0], w[0], 0.3), lerp(CBD[1], w[1], 0.3)], z: lerp(15.4, 14.15, t), pitch: lerp(64, 58, t), bearing: lerp(-50, 35, t),
          op: op({ bld: 0.85, iso: 1, circle: 1, stations: 1 }) };
      }
      case CH.demand: return { c: [31.333, 30.062], z: 12.5, pitch: 58, bearing: -22, op: op({ pillars: 1, track: 1, stations: 1, bld: 0.25 }) };
      case CH.streets: return { c: [31.6835, 30.0185], z: 13.75, pitch: 45, bearing: 8, op: op({ ab: 1, bld: 0.7, stations: 1, track: 0.6 }) };
      default: return { c: corridor, z: 10.5, pitch: 52, bearing: 6, op: op({ posts: 1, track: 1, stations: 1, pulse: 1, bld: 0.4 }) };
    }
  };
  const NK = CH.points + 1;
  function blend(x: number): Look {
    x = clamp(x, 0, NK - 1);
    const i = Math.floor(x), j = Math.min(NK - 1, i + 1), t = smooth(0, 1, x - i);
    const a = keyAt(i, x), b = keyAt(j, x);
    // Long flights arc up a little (lower zoom mid-way) so they read as a fly-over.
    const far = Math.min(1, distM(a.c, b.c) / 4000);
    const dz = Math.abs(a.z - b.z) > 2.5 ? 0 : -0.8 * far * Math.sin(Math.PI * t);
    // Zoom by log interpolation feels even; centre follows the zoom so the dive stays on target.
    const ct = Math.abs(a.z - b.z) > 2.5 ? smooth(0, 1, Math.min(1, t * 1.6)) : t;
    const o = {} as Ops;
    (Object.keys(OP0) as (keyof Ops)[]).forEach((k) => { o[k] = lerp(a.op[k], b.op[k], t); });
    return { c: [lerp(a.c[0], b.c[0], ct), lerp(a.c[1], b.c[1], ct)], z: lerp(a.z, b.z, t) + dz, pitch: lerp(a.pitch, b.pitch, t), bearing: lerp(a.bearing, b.bearing, t), op: o };
  }
  const padding = () => {
    const cw = container.clientWidth, ch = container.clientHeight;
    if (cw / ch < 0.9) return { top: ch * 0.42, bottom: 0, left: 0, right: 0 };
    return document.documentElement.dir === "rtl" ? { top: 0, bottom: 0, left: 0, right: cw * 0.4 } : { top: 0, bottom: 0, left: cw * 0.4, right: 0 };
  };

  const painted: Record<string, string> = {};
  const paint = (layerId: string, prop: string, v: unknown) => {
    const s = JSON.stringify(v);
    if (painted[layerId + prop] === s) return;
    painted[layerId + prop] = s;
    map.setPaintProperty(layerId, prop as never, v as never);
  };
  const q2 = (x: number) => Math.round(x * 50) / 50;
  const setLine = (id: string, coords: LngLat[]) => (map.getSource(id) as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } });

  let key = "", lastWalkS = -1, lastAB = -1;
  const hidden: XY = { x: 0, y: 0, on: false };
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!active || disposed || !styled || !track || prewarming) return;
    time += still ? 0 : dt;
    p += (target - p) * (still ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(target - p) < 0.0004) p = target;
    const cw = container.clientWidth, ch = container.clientHeight, portrait = cw / ch < 0.9;
    const look = blend(p);
    const o = look.op;
    // Continuous motion only where something lives: the running train and the pulses.
    const animating = !still && (o.pulse > 0.02 || (p > CH.egypt + 0.5 && p < CH.video + 0.2));
    const k = `${p.toFixed(4)}|${cw}|${ch}|${document.documentElement.dir}`;
    if (k === key && !animating) return;
    key = k;
    const z = look.z - (portrait ? 0.8 : 0);
    map.jumpTo({ center: look.c, zoom: z, pitch: look.pitch, bearing: look.bearing, padding: padding() });

    paint("track", "line-opacity", q2(o.track)); paint("track-glow", "line-opacity", q2(o.track * 0.55));
    paint("stations", "circle-opacity", q2(o.stations)); paint("stations", "circle-stroke-opacity", q2(o.stations));
    paint("bld", "fill-extrusion-opacity", q2(0.9 * o.bld));
    paint("walk-all", "line-opacity", q2(0.6 * o.walk)); paint("walk-done", "line-opacity", q2(o.walk));
    // Pulsing stations
    if (o.pulse > 0.02) {
      const ph = still ? 0.5 : (time * 0.7) % 1;
      paint("stations-pulse", "circle-radius", ["interpolate", ["linear"], ["zoom"], 5, 3 + 8 * ph, 10, 6 + 22 * ph, 14, 10 + 40 * ph]);
      paint("stations-pulse", "circle-opacity", q2(0.55 * (1 - ph) * o.pulse));
    } else paint("stations-pulse", "circle-opacity", 0);

    // Catchment: the student walks out, the bands rise one by one as their minutes pass.
    const mins = catchMin(p), ci = o.iso;
    const band = (b: number) => smooth(b - 2.5, b + 0.5, mins) * ci;
    const H: Record<number, number> = { 5: 30, 10: 20, 15: 11, 25: 0 };
    paint("iso-ext", "fill-extrusion-height", ["match", ["get", "band_min"], 5, Math.round(H[5] * band(5)), 10, Math.round(H[10] * band(10)), 15, Math.round(H[15] * band(15)), Math.round(H[25] * band(25))]);
    paint("iso-ext", "fill-extrusion-opacity", q2(0.72 * Math.min(1, ci * 1.5)));
    paint("iso-line", "line-opacity", ["match", ["get", "band_min"], 5, q2(band(5)), 10, q2(band(10)), 15, q2(band(15)), q2(band(25))]);
    paint("circle-line", "line-opacity", q2(o.circle));
    paint("circle-hatch", "fill-opacity", q2(o.circle * smooth(13, 16, mins) * 0.9));

    // Demand pillars rise; spot posts rise one by one.
    const grow = smooth(CH.demand - 0.6, CH.demand + 0.1, p) * o.pillars;
    paint("pillars", "fill-extrusion-height", ["*", ["get", "w"], Math.round(DEMAND_M * grow * 100) / 100]);
    paint("pillars", "fill-extrusion-opacity", q2(0.95 * Math.min(1, o.pillars * 2)));
    const n = 44 * smooth(CH.points - 0.65, CH.points - 0.08, p);
    const nr = Math.round(n * 4) / 4;
    paint("posts", "fill-extrusion-height", ["*", ["case", ["get", "pilot"], ["match", ["get", "kind"], "station", 3200, 2600], ["match", ["get", "kind"], "station", 1100, 800]], ["min", 1, ["max", 0, ["-", nr, ["get", "order"]]]]]);
    paint("pilot-rings", "circle-stroke-opacity", q2(o.posts * smooth(CH.points - 0.1, CH.points + 0.15, p)));
    paint("posts", "fill-extrusion-opacity", q2(Math.min(1, o.posts * 2) * 0.95));

    // Streets: straight line, then the walk, then the long bike route drawing itself.
    const sAB = smooth(CH.streets - 0.45, CH.streets + 0.4, p);
    paint("ab-line", "line-opacity", q2(o.ab)); paint("ab-walk", "line-opacity", q2(o.ab)); paint("ab-bike", "line-opacity", q2(o.ab));
    if (abWalk && abBike && Math.abs(sAB - lastAB) > 0.004) {
      lastAB = sAB;
      setLine("abWalk", abWalk.slice(abWalk.total * smooth(0, 0.35, sAB)));
      setLine("abBike", abBike.slice(abBike.total * smooth(0.3, 1, sAB)));
    }

    // Train: runs the line at region scale, glides into CBD for the street chapters, then leaves.
    const kz = 1.6;
    const running = (time * 900) % trackTotal;
    const arrive = cbdM - 1500 * (1 - smooth(CH.train - 1.2, CH.train + 0.35, p)) + 2600 * smooth(CH.walk + 0.6, CH.catch + 0.2, p);
    const toStreet = smooth(CH.line + 0.4, CH.video + 0.2, p);
    const trainS = toStreet < 0.5 ? running : arrive;
    const carLen = CAR_LEN * kz;
    cars.forEach((car, i) => {
      const { pos, heading } = track!.at(trainS - i * (carLen + 1), car.position);
      pos.z = 12 - 1.2;
      car.rotation.z = heading;
      car.scale.setScalar(kz);
      car.visible = z > 12.5;
    });
    // At region scale the train is a glowing dot running the line (3D cars would be a few pixels).
    const dotOp = q2((1 - smooth(12, 13.5, z)) * o.track * smooth(CH.egypt + 0.5, CH.line - 0.2, p));
    paint("train-halo", "circle-opacity", dotOp); paint("train-core", "circle-opacity", dotOp); paint("train-core", "circle-stroke-opacity", dotOp);
    if (dotOp > 0) (map.getSource("trainDot") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: track.at(trainS).ll } });
    // Student: the long walk to GIU, then out from the station again for the catchment.
    let s = -1;
    if (walk && walker && walkerBody) {
      if (p < CH.walk + 0.55) s = walk.total * walkFrac(p);
      else s = Math.min(walk.total, mins * WALK_M_PER_MIN);
      const { heading } = walk.at(s, walker.position);
      walker.rotation.z = heading;
      walker.visible = p > CH.walk - 0.7 && p < CH.catch + 0.7;
      walker.scale.setScalar(clamp(Math.pow(2, 19.3 - z), 1, 9) * 1.2);
      const ph = (s / 1.4) * Math.PI;
      walkerBody.position.z = Math.abs(Math.sin(ph)) * 0.06;
      const inner = walkerBody.children[0]; if (inner) inner.rotation.z = Math.sin(ph) * 0.06;
      if (p < CH.walk + 0.6 && Math.abs(s - lastWalkS) > 2) { lastWalkS = s; setLine("walkDone", walk.slice(s)); }
    }
    map.triggerRepaint();

    if (frameCb) {
      const pr = (ll: LngLat, on: boolean): XY => { if (!on) return hidden; const v = map.project(ll); return { x: v.x, y: v.y, on }; };
      const walkOn = !!walker?.visible && (p < CH.walk + 0.7 || p > CH.catch - 0.6);
      const wl = walk && s >= 0 ? walk.at(s).ll : CBD;
      const inWalk = p > CH.walk - 0.6 && p < CH.walk + 0.7;
      const inAB = o.ab > 0.5;
      frameCb({
        walker: { ...pr(wl, walkOn), sec: s >= 0 ? (s / WALK_M_PER_MIN) * 60 : 0, m: Math.max(0, s) },
        from: pr(walk ? walk.ll[0] : CBD, inWalk), to: pr(walk ? walk.ll[walk.ll.length - 1] : CBD, inWalk),
        points: Math.round(n),
        line: pr([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], inAB),
        walkAB: pr(abWalk ? abWalk.at(abWalk.total * 0.5).ll : A, inAB && sAB > 0.3),
        bikeAB: pr(abBike ? abBike.at(abBike.total * 0.45).ll : A, inAB && sAB > 0.85),
      });
    }
  }
  raf = requestAnimationFrame(frame);
  const ro = new ResizeObserver(() => { map.resize(); key = ""; });
  ro.observe(container);

  return {
    setProgress: (x) => { target = x; },
    setActive: (a) => { if (a && !active) { last = performance.now(); key = ""; } active = a; },
    onFrame: (cb) => { frameCb = cb; },
    ready,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); });
      map.remove();
    },
  };
}
