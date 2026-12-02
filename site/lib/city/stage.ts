// The city stage (chapters 3–4): MapLibre in 3D over Esri imagery, real GlobalBuildingAtlas
// buildings, and a three.js custom layer with the elevated monorail on its real OSM track,
// the train, and a walker leaving Central Business District station on the real walking route
// to GIU. Scroll position `p` (one unit per chapter) drives the camera and every layer.

import * as maplibregl from "maplibre-gl";
import { MercatorCoordinate, type Map as MlMap, type CustomLayerInterface, type GeoJSONSource } from "maplibre-gl";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { asset } from "../assets";
import { lerp, smooth } from "../orbit/geo3";

type LngLat = [number, number];
type FC = GeoJSON.FeatureCollection;

export type CityInfo = {
  walk: number;             // 0..1 along the CBD→GIU walk
  walker: { x: number; y: number; on: boolean };
  from: { x: number; y: number }; to: { x: number; y: number };
  points: number;           // points revealed (0..44)
};

export type CityStage = {
  setProgress: (p: number) => void;
  setActive: (a: boolean) => void;
  onFrame: (cb: (i: CityInfo) => void) => void;
  ready: Promise<void>;
  facts: Promise<CityFacts>;
  dispose: () => void;
};

export type CityFacts = { walkM: number; walkMin: number; bikeMin: number; isoArea15: number; isoShare: number; cells: number; cbdWalkB: number; cbdBikeB: number };

const CBD: LngLat = [31.6891649, 30.0172912];
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const TEAL = "#16B8A6", SKY = "#4C85E8", AMBER = "#F3AC4D", NAVY = "#102A43";

const getJSON = <T = FC>(u: string): Promise<T> => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

// ---- geometry helpers ---------------------------------------------------------------------
const R = 6371008.8, D = Math.PI / 180;
function ringArea(ring: number[][]) {
  const lat0 = ring[0][1] * D;
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = [ring[i][0] * D * R * Math.cos(lat0), ring[i][1] * D * R];
    const [x2, y2] = [ring[i + 1][0] * D * R * Math.cos(lat0), ring[i + 1][1] * D * R];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}
function polyArea(g: GeoJSON.Geometry): number {
  if (g.type === "Polygon") return ringArea(g.coordinates[0]) - g.coordinates.slice(1).reduce((a, r) => a + ringArea(r), 0);
  if (g.type === "MultiPolygon") return g.coordinates.reduce((a, poly) => a + ringArea(poly[0]) - poly.slice(1).reduce((b, r) => b + ringArea(r), 0), 0);
  return 0;
}
function circle(center: LngLat, radiusM: number, n = 128): GeoJSON.Feature {
  const ring: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    ring.push([center[0] + (radiusM * Math.cos(a)) / (R * Math.cos(center[1] * D)) / D, center[1] + (radiusM * Math.sin(a)) / R / D]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

/** A polyline in local metres with cumulative lengths, for placing things along it. */
class Path {
  pts: THREE.Vector3[]; cum: number[]; total: number; lngLat: LngLat[];
  constructor(coords: LngLat[], toLocal: (c: LngLat) => THREE.Vector3) {
    this.lngLat = coords;
    this.pts = coords.map(toLocal);
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.total = this.cum[this.cum.length - 1];
  }
  /** Position, heading (radians from +x) and lng/lat at distance s. */
  at(s: number, out = new THREE.Vector3()): { pos: THREE.Vector3; heading: number; ll: LngLat } {
    s = Math.max(0, Math.min(this.total, s));
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
    const seg = this.cum[hi] - this.cum[lo] || 1, t = (s - this.cum[lo]) / seg;
    const a = this.pts[lo], b = this.pts[hi];
    out.copy(a).lerp(b, t);
    const la = this.lngLat[lo], lb = this.lngLat[hi];
    return { pos: out, heading: Math.atan2(b.y - a.y, b.x - a.x), ll: [lerp(la[0], lb[0], t), lerp(la[1], lb[1], t)] };
  }
  slice(s: number): LngLat[] {
    const out: LngLat[] = [this.lngLat[0]];
    for (let i = 1; i < this.cum.length && this.cum[i] < s; i++) out.push(this.lngLat[i]);
    if (s > 0) out.push(this.at(s).ll);
    return out;
  }
}

// ---- models --------------------------------------------------------------------------------
async function loadGlb(url: string | null): Promise<GLTF | null> {
  if (!url) return null;
  // The generated models are meshopt-compressed with WebP textures.
  try { return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); } catch { return null; }
}
/** Centres a Y-up model on its footprint, scales its largest horizontal side (or height) to `size`, and turns it Z-up. */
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
  const body = new THREE.Mesh(new THREE.BoxGeometry(len, 3.2, 3.6), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.4, metalness: 0.2 }));
  body.position.y = 1.8;
  const band = new THREE.Mesh(new THREE.BoxGeometry(len * 1.002, 0.9, 3.62), new THREE.MeshStandardMaterial({ color: 0x102a43, roughness: 0.2, metalness: 0.4 }));
  band.position.y = 2.3;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(len * 1.004, 0.35, 3.64), new THREE.MeshStandardMaterial({ color: 0x16b8a6, emissive: 0x16b8a6, emissiveIntensity: 0.4 }));
  stripe.position.y = 1.2;
  g.add(body, band, stripe);
  const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(g);
  return up;
}

function fallbackPerson() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3ac4d, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x102a43, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), mat); body.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat); head.position.y = 1.68;
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.32), dark); bag.position.set(-0.22, 1.2, 0);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), dark); legL.position.set(0, 0.45, 0.1); legL.name = "legL";
  const legR = legL.clone(); legR.position.z = -0.1; legR.name = "legR";
  g.add(body, head, bag, legL, legR);
  const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(g);
  return up;
}

// ---- the stage ------------------------------------------------------------------------------
export function createCityStage(container: HTMLElement): CityStage {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const map: MlMap = new maplibregl.Map({
    container, interactive: false, attributionControl: { compact: true }, fadeDuration: 0,
    pixelRatio: Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75), maxPitch: 78,
    canvasContextAttributes: { antialias: true, powerPreference: "high-performance" },
    center: CBD, zoom: 15.5, pitch: 60, bearing: -30,
    style: {
      version: 8,
      sources: {
        sat: { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
        bld: { type: "vector", tiles: [`${location.origin}/tiles/buildings/{z}/{x}/{y}.pbf`], minzoom: 12, maxzoom: 14,
          bounds: [30.8048, 29.8401, 31.8569, 30.3524], attribution: "Buildings: GlobalBuildingAtlas (TUM)" },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#07111d" } },
        { id: "sat", type: "raster", source: "sat", paint: { "raster-saturation": -0.45, "raster-brightness-max": 0.6, "raster-contrast": 0.08, "raster-opacity": 1 } },
      ],
    },
  });
  if (process.env.NODE_ENV !== "production") (window as unknown as { __city: MlMap }).__city = map;

  let styled = false, disposed = false, active = true, target = 0, p = -0.5, raf = 0, last = performance.now();
  let frameCb: ((i: CityInfo) => void) | null = null;
  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => { resolveReady = r; });

  // Local frame: metres east (x), north (y), up (z) from CBD station.
  const O = MercatorCoordinate.fromLngLat(CBD, 0), S = O.meterInMercatorCoordinateUnits();
  const toLocal = (c: LngLat) => { const m = MercatorCoordinate.fromLngLat(c, 0); return new THREE.Vector3((m.x - O.x) / S, -(m.y - O.y) / S, 0); };
  const modelM = new THREE.Matrix4().makeTranslation(O.x, O.y, O.z).scale(new THREE.Vector3(S, -S, S));

  const data = Promise.all([
    getJSON("/data/monorail_east.geojson"), getJSON("/data/stations_monorail_east.geojson"), getJSON("/data/isochrones_monorail_east.geojson"),
    getJSON<{ lon: number[]; lat: number[]; w: number[] }>("/data/demand_cells_corridor.json"), getJSON("/data/demo_routes.geojson"), getJSON("/data/railhop_points.geojson"),
  ]);

  let resolveFacts!: (f: CityFacts) => void;
  const facts = new Promise<CityFacts>((r) => { resolveFacts = r; });

  // three.js scene, filled once the data is in
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a3440, 1.6));
  const sunL = new THREE.DirectionalLight(0xfff1dc, 2.2); sunL.position.set(-0.5, -0.8, 1.2); scene.add(sunL);
  let renderer: THREE.WebGLRenderer | null = null;
  let track: Path | null = null, walk: Path | null = null, cbdM = 0;
  const cars: THREE.Object3D[] = [];
  let walker: THREE.Object3D | null = null, mixer: THREE.AnimationMixer | null = null, walkerHalo: THREE.Mesh | null = null;
  // Real sizes (car 13 m, person 1.75 m), enlarged so they read from the air.
  const CAR_LEN = 13 * 1.6, PERSON = 1.75 * 7;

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

  map.on("load", async () => {
    const [mono, stations, iso, cells, routes, points] = await data;
    if (disposed) return;
    const trackF = mono.features[0] as GeoJSON.Feature<GeoJSON.LineString, { length_m: number; stops: { station_id: string; m: number }[] }>;
    track = new Path(trackF.geometry.coordinates as LngLat[], toLocal);
    // Stop marks are in the track's own metres: rescale to the local path.
    const k = track.total / trackF.properties.length_m;
    cbdM = (trackF.properties.stops.find((s) => s.station_id === "S132")?.m ?? 44537) * k;
    const walkF = routes.features.find((f) => f.properties?.route_id === "CBD-GIU-walk") as GeoJSON.Feature<GeoJSON.LineString>;
    const bikeF = routes.features.find((f) => f.properties?.route_id === "CBD-GIU-bike");
    walk = new Path(walkF.geometry.coordinates as LngLat[], toLocal);

    // Facts computed from the data (never typed in)
    const isoCbd = iso.features.filter((f) => f.properties?.station_id === "S132");
    const a15 = polyArea(isoCbd.find((f) => f.properties?.band_min === 15)!.geometry) / 1e6;
    const cbdB = points.features.find((f) => f.properties?.point_id === "S132-B")!.properties!;
    resolveFacts({
      walkM: walkF.properties!.length_m, walkMin: walkF.properties!.minutes, bikeMin: bikeF?.properties?.minutes ?? 0,
      isoArea15: a15, isoShare: (a15 / (Math.PI * 1 * 1)) * 100, cells: cells.lon.length,
      cbdWalkB: cbdB.walk_from_station_m, cbdBikeB: cbdB.bike_from_station_m,
    });

    // ---- 2D layers ----
    const order = [...points.features].sort((a, b) => (a.properties!.station_no - b.properties!.station_no) || (a.properties!.kind === "station" ? -1 : 1));
    order.forEach((f, i) => { f.properties!.order = i; });
    map.addSource("track", { type: "geojson", data: mono });
    map.addSource("stations", { type: "geojson", data: stations });
    map.addSource("iso", { type: "geojson", data: { type: "FeatureCollection", features: isoCbd.sort((a, b) => b.properties!.band_min - a.properties!.band_min) } });
    map.addSource("circle", { type: "geojson", data: circle(CBD, 1000) });
    map.addSource("demand", { type: "geojson", data: { type: "FeatureCollection", features: cells.lon.map((x, i) => ({ type: "Feature", properties: { w: cells.w[i] }, geometry: { type: "Point", coordinates: [x, cells.lat[i]] } })) } });
    map.addSource("links", { type: "geojson", data: { type: "FeatureCollection", features: routes.features.filter((f) => f.properties?.kind === "point_link") } });
    map.addSource("walkAll", { type: "geojson", data: walkF });
    map.addSource("walkDone", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } } });
    map.addSource("points", { type: "geojson", data: { type: "FeatureCollection", features: order } });

    map.addLayer({ id: "demand", type: "heatmap", source: "demand", paint: {
      "heatmap-weight": ["interpolate", ["linear"], ["get", "w"], 0, 0, 4, 0.35, 30, 1],
      "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 9, 0.45, 13, 0.9],
      "heatmap-radius": ["interpolate", ["exponential", 2], ["zoom"], 9, 5, 12, 20, 14, 60],
      "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(16,42,67,0)", 0.15, "rgba(76,133,232,0.55)", 0.4, "rgba(22,184,166,0.8)", 0.7, "rgba(243,172,77,0.92)", 1, "rgba(255,246,228,1)"],
      "heatmap-opacity": 0,
    } });
    map.addLayer({ id: "iso-fill", type: "fill", source: "iso", paint: { "fill-color": TEAL, "fill-opacity": 0 } });
    map.addLayer({ id: "iso-line", type: "line", source: "iso", paint: { "line-color": TEAL, "line-width": 1.6, "line-opacity": 0 } });
    map.addLayer({ id: "circle-fill", type: "fill", source: "circle", paint: { "fill-color": AMBER, "fill-opacity": 0 } });
    map.addLayer({ id: "circle-line", type: "line", source: "circle", paint: { "line-color": AMBER, "line-width": 2.6, "line-dasharray": [2, 1.5], "line-opacity": 0 } });
    map.addLayer({ id: "links-walk", type: "line", source: "links", filter: ["==", ["get", "mode"], "walk"], layout: { "line-cap": "round" },
      paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 14, 2.5], "line-dasharray": [1, 1.6], "line-opacity": 0 } });
    map.addLayer({ id: "links-bike", type: "line", source: "links", filter: ["==", ["get", "mode"], "bike"], layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": TEAL, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.6, 13, 4, 15, 6], "line-opacity": 0 } });
    map.addLayer({ id: "walk-all", type: "line", source: "walkAll", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": 3, "line-dasharray": [0.6, 1.6], "line-opacity": 0 } });
    map.addLayer({ id: "walk-done", type: "line", source: "walkDone", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": AMBER, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3, 17, 7], "line-opacity": 0, "line-blur": 0.5 } });
    map.addLayer({ id: "track", type: "line", source: "track", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": SKY, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 2, 13, 3.5, 15, 2], "line-opacity": 0.9 } });
    map.addLayer({ id: "bld", type: "fill-extrusion", source: "bld", "source-layer": "buildings", minzoom: 12, paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["get", "h"], 3, "#2b4560", 15, "#3d5c7d", 40, "#6d8fb3"],
      "fill-extrusion-height": ["get", "h"], "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.88, "fill-extrusion-vertical-gradient": true,
    } });
    map.addLayer(layer);
    map.addLayer({ id: "stations", type: "circle", source: "stations", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 3, 14, 7, 15.2, 6, 16, 0], "circle-color": "#ffffff", "circle-stroke-color": NAVY, "circle-stroke-width": 2, "circle-opacity": 1, "circle-stroke-opacity": 1,
    } });
    map.addLayer({ id: "points-halo", type: "circle", source: "points", filter: ["<", ["get", "order"], 0], paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 9, 14, 22], "circle-color": ["match", ["get", "kind"], "station", TEAL, SKY], "circle-opacity": 0.22, "circle-blur": 0.6,
    } });
    map.addLayer({ id: "points", type: "circle", source: "points", filter: ["<", ["get", "order"], 0], paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 4, 14, 9], "circle-color": ["match", ["get", "kind"], "station", TEAL, SKY], "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.6,
    } });

    styled = true;

    // ---- 3D: the elevated guideway, its piers, the train, the walker ----
    const BEAM_Z = 12, BEAM_H = 2.4, BEAM_W = 5;
    const segs = track.pts.length - 1;
    const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd9e2ec, roughness: 0.7 }), segs);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), sc = new THREE.Vector3(), mid = new THREE.Vector3();
    for (let i = 0; i < segs; i++) {
      const a = track.pts[i], b = track.pts[i + 1], len = a.distanceTo(b);
      mid.copy(a).add(b).multiplyScalar(0.5); mid.z = BEAM_Z - BEAM_H / 2;
      q.setFromAxisAngle(Z, Math.atan2(b.y - a.y, b.x - a.x));
      m4.compose(mid, q, sc.set(len + 0.6, BEAM_W, BEAM_H)); beam.setMatrixAt(i, m4);
    }
    const nPier = Math.floor(track.total / 45);
    const piers = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.4, 1, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbcc8d6, roughness: 0.8 }), nPier);
    for (let i = 0; i < nPier; i++) {
      const { pos } = track.at(i * 45 + 20, new THREE.Vector3());
      m4.compose(pos.setZ((BEAM_Z - BEAM_H) / 2), q.identity(), sc.set(1, 1, BEAM_Z - BEAM_H)); piers.setMatrixAt(i, m4);
    }
    // Station at CBD: two side platforms along the beam (no roof, so the train stays in view).
    const plat = new THREE.Group();
    {
      const { pos, heading } = track.at(cbdM, new THREE.Vector3());
      const pm = new THREE.MeshStandardMaterial({ color: 0x16b8a6, roughness: 0.4, emissive: 0x0b5c53, emissiveIntensity: 0.5 });
      [-1, 1].forEach((side) => { const b = new THREE.Mesh(new THREE.BoxGeometry(110, 6, 1.4), pm); b.position.set(0, side * 9, 0); plat.add(b); });
      plat.position.set(pos.x, pos.y, BEAM_Z - 1); plat.rotation.z = heading;
    }
    scene.add(beam, piers, plat);

    const [monoUrl, walkUrl, personUrl] = await Promise.all([asset("models/monorail.glb"), asset("models/pedestrian_walk.glb"), asset("models/pedestrian.glb")]);
    const [monoG, walkG] = await Promise.all([loadGlb(monoUrl), loadGlb(walkUrl ?? personUrl)]);
    if (disposed) return;
    for (let i = 0; i < 3; i++) {
      const car = monoG ? fit(SkeletonUtils.clone(monoG.scene), CAR_LEN, "length") : fallbackCar(CAR_LEN);
      const holder = new THREE.Group(); holder.add(car); scene.add(holder); cars.push(holder);
    }
    if (walkG) {
      walker = fit(walkG.scene, PERSON, "height");
      if (walkG.animations.length) { mixer = new THREE.AnimationMixer(walkG.scene); mixer.clipAction(walkG.animations[0]).play(); }
    } else walker = fallbackPerson();
    const wh = new THREE.Group(); wh.add(walker); walker = wh;
    walkerHalo = new THREE.Mesh(new THREE.RingGeometry(5, 8, 48), new THREE.MeshBasicMaterial({ color: 0xf3ac4d, transparent: true, opacity: 0.85, depthWrite: false }));
    walkerHalo.position.z = 0.4;
    walker.add(walkerHalo);
    scene.add(walker);
    resolveReady();
    key = "";
  });

  // ---- camera keyframes -----------------------------------------------------------------------
  type Look = { c: LngLat; z: number; pitch: number; bearing: number; op: Record<string, number> };
  const OPS = ["demand", "iso", "circle", "links", "walk", "points", "bld", "stations"] as const;
  const op = (o: Partial<Record<(typeof OPS)[number], number>>) => Object.fromEntries(OPS.map((k) => [k, o[k] ?? 0]));
  const walkFrac = (x: number) => smooth(0.45, 1.5, x);
  const corridor: LngLat = [31.56, 30.035];
  const keys: ((x: number) => Look)[] = [
    () => {
      const at = track ? track.at(cbdM - 260).ll : CBD;
      return { c: at, z: 16.4, pitch: 66, bearing: -64, op: op({ bld: 1, stations: 1 }) };
    },
    (x) => {
      const f = walkFrac(x);
      const w = walk ? walk.at(walk.total * f).ll : CBD;
      const centre: LngLat = [lerp(w[0], 31.6955, smooth(0.55, 1, f)), lerp(w[1], 30.0108, smooth(0.55, 1, f))];
      return { c: centre, z: lerp(16.6, 14.9, smooth(0.5, 1, f)), pitch: lerp(60, 52, f), bearing: lerp(-40, -10, f), op: op({ bld: 1, walk: 1, stations: 1 }) };
    },
    () => ({ c: [31.6905, 30.0155], z: 13.55, pitch: 28, bearing: 0, op: op({ bld: 0.7, iso: 1, circle: 1, walk: 0.4, stations: 1 }) }),
    () => ({ c: corridor, z: 10.55, pitch: 32, bearing: -6, op: op({ demand: 1, stations: 1, bld: 0.5 }) }),
    () => ({ c: [31.6935, 30.0105], z: 13.2, pitch: 48, bearing: 20, op: op({ links: 1, demand: 0.15, stations: 1, bld: 0.8 }) }),
    () => ({ c: corridor, z: 10.65, pitch: 42, bearing: 4, op: op({ points: 1, links: 0.45, demand: 0.35, stations: 1, bld: 0.5 }) }),
  ];

  function blend(x: number): Look {
    const i = Math.max(0, Math.min(keys.length - 1, Math.floor(x))), j = Math.min(keys.length - 1, i + 1);
    const t = smooth(0, 1, x - i), a = keys[i](x), b = keys[j](x);
    // Zoom eases through a lower point between far-apart keys (a short fly-over), the rest lerps.
    const dz = Math.abs(a.z - b.z) > 1.5 ? 0 : -0.6 * Math.sin(Math.PI * t) * Math.min(1, Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) * 40);
    return {
      c: [lerp(a.c[0], b.c[0], t), lerp(a.c[1], b.c[1], t)], z: lerp(a.z, b.z, t) + dz, pitch: lerp(a.pitch, b.pitch, t),
      bearing: lerp(a.bearing, b.bearing, t), op: Object.fromEntries(OPS.map((k) => [k, lerp(a.op[k], b.op[k], t)])),
    };
  }

  // ---- paint updates, only when a value moved ----
  const painted: Record<string, string> = {};
  const paint = (layerId: string, prop: string, v: unknown) => {
    const s = JSON.stringify(v);
    if (painted[layerId + prop] === s) return;
    painted[layerId + prop] = s;
    map.setPaintProperty(layerId, prop as never, v as never);
  };
  const q2 = (x: number) => Math.round(x * 50) / 50;

  let key = "", lastWalkS = -1, lastPoints = -1, prevP = p;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!active || disposed || !styled || !track) return;
    p += (target - p) * (1 - Math.exp(-dt * 6));
    if (Math.abs(target - p) < 0.0005) p = target;
    const cw = container.clientWidth, ch = container.clientHeight, portrait = cw / ch < 0.9;
    const rtl = document.documentElement.dir === "rtl";
    const k = `${p.toFixed(4)}|${cw}|${ch}|${rtl}`;
    if (k === key) return;
    key = k;
    const x = Math.max(0, Math.min(keys.length - 1, p));
    const look = blend(x);
    const pad = portrait ? { top: ch * 0.4, bottom: 0, left: 0, right: 0 } : rtl ? { top: 0, bottom: 0, left: 0, right: cw * 0.38 } : { top: 0, bottom: 0, left: cw * 0.38, right: 0 };
    map.jumpTo({ center: look.c, zoom: look.z - (portrait ? 0.75 : 0), pitch: look.pitch, bearing: look.bearing, padding: pad });

    const o = look.op;
    paint("demand", "heatmap-opacity", q2(o.demand));
    paint("iso-fill", "fill-opacity", ["match", ["get", "band_min"], 5, q2(0.32 * o.iso * smooth(1.75, 1.95, p)), 10, q2(0.24 * o.iso * smooth(1.85, 2.05, p)), 15, q2(0.18 * o.iso * smooth(1.95, 2.15, p)), q2(0.1 * o.iso * smooth(2.05, 2.25, p))]);
    paint("iso-line", "line-opacity", q2(0.9 * o.iso * smooth(1.75, 2.0, p)));
    paint("circle-line", "line-opacity", q2(o.circle * smooth(1.5, 1.7, p)));
    paint("circle-fill", "fill-opacity", q2(0.07 * o.circle * smooth(1.5, 1.7, p)));
    paint("links-bike", "line-opacity", q2(o.links));
    paint("links-walk", "line-opacity", q2(o.links * 0.7));
    paint("walk-all", "line-opacity", q2(0.55 * o.walk));
    paint("walk-done", "line-opacity", q2(o.walk));
    paint("bld", "fill-extrusion-opacity", q2(0.88 * o.bld));
    paint("stations", "circle-opacity", q2(o.stations)); paint("stations", "circle-stroke-opacity", q2(o.stations));

    const n = Math.round(44 * smooth(4.4, 4.95, p));
    if (n !== lastPoints) { lastPoints = n; map.setFilter("points", ["<", ["get", "order"], n]); map.setFilter("points-halo", ["<", ["get", "order"], n]); }

    // Train: glides into CBD station as the first chapter centres, waits, then leaves.
    const trainS = cbdM - 1500 * (1 - smooth(-1.2, 0.35, p)) + 2600 * smooth(1.6, 3.2, p);
    cars.forEach((car, i) => {
      const { pos, heading } = track!.at(trainS - i * (CAR_LEN + 0.8), car.position);
      pos.z = 12 - 1.2;
      car.rotation.z = heading;
    });
    // Walker
    const f = walkFrac(p);
    if (walker && walk) {
      const s = walk.total * f;
      const { heading } = walk.at(s, walker.position);
      walker.rotation.z = heading;
      walker.visible = p > 0.3 && p < 1.75;
      const ds = Math.abs(p - prevP);
      if (mixer) mixer.update(Math.min(0.2, ds * 22));
      else {
        // No walk clip (pedestrian.glb is a static pose): a stride-timed bob and sway.
        const ph = (s / 1.4) * Math.PI;
        const body = walker.children[0];
        body.position.z = Math.abs(Math.sin(ph)) * PERSON * 0.035;
        const inner = body.children[0];
        if (inner) inner.rotation.z = Math.sin(ph) * 0.06;
        walker.traverse((m) => { if (m.name === "legL") m.rotation.z = Math.sin(ph) * 0.5; if (m.name === "legR") m.rotation.z = -Math.sin(ph) * 0.5; });
      }
      if (Math.abs(s - lastWalkS) > 2 || (s === 0 && lastWalkS !== 0)) {
        lastWalkS = s;
        (map.getSource("walkDone") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: walk.slice(s) } });
      }
    }
    prevP = p;
    map.triggerRepaint();

    if (frameCb && walk && walker) {
      const wp = map.project(walk.at(walk.total * f).ll), a = map.project(walk.lngLat[0]), b = map.project(walk.lngLat[walk.lngLat.length - 1]);
      frameCb({ walk: f, walker: { x: wp.x, y: wp.y, on: walker.visible }, from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y }, points: n });
    }
  }
  raf = requestAnimationFrame(frame);
  const ro = new ResizeObserver(() => { map.resize(); key = ""; });
  ro.observe(container);

  return {
    setProgress: (x) => { target = x; },
    setActive: (a) => { if (a && !active) { last = performance.now(); key = ""; } active = a; },
    onFrame: (cb) => { frameCb = cb; },
    ready, facts,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); });
      map.remove();
    },
  };
}
