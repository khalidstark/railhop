// Runs before `dev` and `build`. Copies the shared RAILHOP data, the building tiles and the
// generated assets into public/, writes public/assets/manifest.json (which optional assets
// exist, so the page never requests a missing file), and serves MapLibre's worker from public/.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const repo = join(root, "..");
const pub = join(root, "public");

// 1. Shared data (the only source of figures and geography)
mkdirSync(join(pub, "data"), { recursive: true });
cpSync(join(repo, "shared/data"), join(pub, "data"), { recursive: true });
mkdirSync(join(root, "generated"), { recursive: true });
copyFileSync(join(repo, "shared/data/business_case.json"), join(root, "generated/business_case.json"));
// The optimiser plan (team analysis): JSON as is, plus the station table as JSON for the page.
// The pilot with CBD forced open and its pair CBD Station ↔ GIU Campus (the plan we present),
// the 12-point pilot without GIU, and the ride-cap sensitivity runs.
for (const f of ["pitch_scenario.json", "pilot_optimisation.json", "pilot_optimisation_with_giu.json", "pilot_optimisation_cap5.1.json", "pilot_optimisation_cap12.json"])
  copyFileSync(join(repo, "shared/data", f), join(root, "generated", f));
{
  const csv = (f) => {
    const [head, ...rows] = readFileSync(join(repo, "shared/data", f), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
    return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, isNaN(+r[i]) || r[i] === "" ? r[i] : +r[i]])));
  };
  writeFileSync(join(root, "generated/pilot_stations.json"), JSON.stringify(csv("pilot_optimisation_stations_with_giu.csv")));
  const pts = JSON.parse(readFileSync(join(repo, "shared/data/railhop_points.geojson"), "utf8"));
  const ar = Object.fromEntries(pts.features.map((f) => [f.properties.station_id, f.properties.station_ar]));
  writeFileSync(join(root, "generated/station_names_ar.json"), JSON.stringify(ar));
  const order = [...new Map(pts.features.map((f) => [f.properties.station_id, { id: f.properties.station_id, name: f.properties.station, ar: f.properties.station_ar, no: f.properties.station_no }])).values()].sort((a, b) => a.no - b.no);
  writeFileSync(join(root, "generated/stations_order.json"), JSON.stringify(order));
}

// 2. Building tiles (GlobalBuildingAtlas, East-monorail corridor)
const tilesSrc = join(repo, "shared/tiles/buildings");
const tilesDst = join(pub, "tiles/buildings");
if (!existsSync(join(tilesDst, "tiles.json")) || statSync(join(tilesDst, "tiles.json")).mtimeMs < statSync(join(tilesSrc, "tiles.json")).mtimeMs) {
  rmSync(tilesDst, { recursive: true, force: true });
  mkdirSync(tilesDst, { recursive: true });
  cpSync(tilesSrc, tilesDst, { recursive: true });
}

// 3. Generated assets (Higgsfield); any of them may still be missing
const assetsSrc = join(repo, "assets");
const assetsDst = join(pub, "assets");
rmSync(assetsDst, { recursive: true, force: true });
mkdirSync(assetsDst, { recursive: true });
const files = [];
const walk = (dir) => {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "raw") walk(p); continue; }
    if (!/\.(glb|png|jpe?g|webp|mp4|webm|svg)$/i.test(name)) continue;
    const rel = relative(assetsSrc, p);
    mkdirSync(join(assetsDst, rel, ".."), { recursive: true });
    copyFileSync(p, join(assetsDst, rel));
    files.push(rel.split("\\").join("/"));
  }
};
walk(assetsSrc);
writeFileSync(join(assetsDst, "manifest.json"), JSON.stringify({ files }, null, 1));

// 4. App screenshots for the App chapter (from the app's own e2e run), when present
const shotsSrc = join(repo, "app/docs/screenshots"), shotsDst = join(pub, "app-shots");
rmSync(shotsDst, { recursive: true, force: true });
mkdirSync(shotsDst, { recursive: true });
const APP_SHOTS = ["06-home", "08-routes", "10-routes-closure", "13-quote", "15-scan", "17-ride", "19-receipt", "25-owner", "22-missions-verified"];
let nShots = 0;
for (const lang of ["en", "ar"]) for (const n of [...APP_SHOTS.map((s) => `phone-${lang}-${s}`), `desktop-${lang}-ops-final`]) {
  const arNames = {"06-home":"02-home","08-routes":"04-routes","10-routes-closure":"05-routes-closure","13-quote":"08-quote","15-scan":"10-scan","17-ride":"11-ride","19-receipt":"12-receipt","25-owner":"16-owner","22-missions-verified":"14-missions-verified"};
  const sourceName = n.startsWith("phone-ar-") ? "phone-ar-" + arNames[n.slice(9)] : n;
  const f = join(shotsSrc, `${sourceName}.webp`);
  if (existsSync(f)) { copyFileSync(f, join(shotsDst, `${n}.webp`)); nShots++; }
}
writeFileSync(join(shotsDst, "manifest.json"), JSON.stringify({ shots: APP_SHOTS, n: nShots }));

// 5. MapLibre worker
mkdirSync(join(pub, "maplibre"), { recursive: true });
copyFileSync(join(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"), join(pub, "maplibre/maplibre-gl-worker.mjs"));

console.log(`prepare: data, tiles, ${files.length} asset(s), ${nShots} app screenshot(s), worker`);
