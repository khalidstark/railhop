// Runs before `dev` and `build`. Copies the shared RAILHOP data, the building tiles and the
// generated assets into public/, writes public/assets/manifest.json (which optional assets
// exist, so the page never requests a missing file), and serves MapLibre's worker from public/.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const repo = join(root, "..");
const pub = join(root, "public");

// 1. Shared data (the only source of figures and geography)
mkdirSync(join(pub, "data"), { recursive: true });
cpSync(join(repo, "shared/data"), join(pub, "data"), { recursive: true });
mkdirSync(join(root, "generated"), { recursive: true });
copyFileSync(join(repo, "shared/data/business_case.json"), join(root, "generated/business_case.json"));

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

// 4. MapLibre worker
mkdirSync(join(pub, "maplibre"), { recursive: true });
copyFileSync(join(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"), join(pub, "maplibre/maplibre-gl-worker.mjs"));

console.log(`prepare: data, tiles, ${files.length} asset(s), worker`);
