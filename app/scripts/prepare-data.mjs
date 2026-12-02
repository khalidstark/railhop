// Copies shared RAILHOP data into public/ (originals are never edited).
// shared/data -> public/data, shared/tiles/buildings -> public/tiles/buildings,
// assets/{images,models} -> public/assets (+ assets.json listing what exists),
// RTL text plugin -> public/vendor.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '..');
const repo = path.resolve(app, '..');
const pub = path.join(app, 'public');

function copyDir(src, dst, filter = () => true) {
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) n += copyDir(s, d, filter);
    else if (filter(e.name)) {
      const ss = fs.statSync(s);
      if (!fs.existsSync(d) || fs.statSync(d).size !== ss.size || fs.statSync(d).mtimeMs < ss.mtimeMs) {
        fs.copyFileSync(s, d);
      }
      n++;
    }
  }
  return n;
}

const nData = copyDir(path.join(repo, 'shared/data'), path.join(pub, 'data'));
const nTiles = copyDir(path.join(repo, 'shared/tiles/buildings'), path.join(pub, 'tiles/buildings'));

const APP_MODELS = ['bike.glb', 'bike_point.glb', 'minibus.glb'];
const assetFiles = [];
for (const sub of ['images', 'models']) {
  const src = path.join(repo, 'assets', sub);
  if (!fs.existsSync(src)) continue;
  for (const f of fs.readdirSync(src)) {
    if (f.startsWith('.')) continue;
    // Only the files the app uses (keeps the deploy small).
    if (sub === 'models' && !APP_MODELS.includes(f)) continue;
    if (sub === 'images' && !/^(onboarding-|logo)/.test(f)) continue;
    fs.mkdirSync(path.join(pub, 'assets', sub), { recursive: true });
    fs.copyFileSync(path.join(src, f), path.join(pub, 'assets', sub, f));
    assetFiles.push(`${sub}/${f}`);
  }
}
fs.mkdirSync(path.join(pub, 'assets'), { recursive: true });
fs.writeFileSync(path.join(pub, 'assets', 'assets.json'), JSON.stringify({ files: assetFiles }, null, 1));

const rtl = path.join(app, 'node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js');
if (fs.existsSync(rtl)) {
  fs.mkdirSync(path.join(pub, 'vendor'), { recursive: true });
  fs.copyFileSync(rtl, path.join(pub, 'vendor', 'mapbox-gl-rtl-text.js'));
}
console.log(`prepare-data: ${nData} data files, ${nTiles} building tiles, ${assetFiles.length} assets`);
