// Build site, app and map into one static dist/ for Vercel.
//   /            site/out        (Next.js static export)
//   /app/        app/dist        (Vite PWA, base /app/)
//   /map/        analysis map    (copied from ../cairo-lastmile-micromobility/web, building tiles from shared/tiles)
//   /assets/     assets/{models,images,video}
// Usage: node scripts/assemble.mjs [--skip-build]
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');
const lastMile = path.resolve(root, '..', 'cairo-lastmile-micromobility', 'web');
const skip = process.argv.includes('--skip-build');
const run = (cmd, cwd) => { console.log(`$ ${cmd}  (${path.relative(root, cwd) || '.'})`); execSync(cmd, { cwd, stdio: 'inherit' }); };
const copy = (from, to, filter) => fs.cpSync(from, to, { recursive: true, dereference: true, filter });

if (!skip) {
  for (const d of ['site', 'app']) {
    const cwd = path.join(root, d);
    if (!fs.existsSync(path.join(cwd, 'node_modules'))) run('npm ci', cwd);
    run('npm run build', cwd);
  }
}
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

copy(path.join(root, 'site', 'out'), dist);
copy(path.join(root, 'app', 'dist'), path.join(dist, 'app'), (src) => !path.relative(path.join(root, 'app', 'dist'), src).startsWith('tiles'));
copy(path.join(root, 'assets'), path.join(dist, 'assets'), (src) => !src.includes(`${path.sep}raw`) && !src.endsWith('spend.json'));

// map: everything except the local tiles symlink and screenshots; building tiles come from the corridor subset
const mapOut = path.join(dist, 'map');
copy(lastMile, mapOut, (src) => {
  const rel = path.relative(lastMile, src);
  return !rel.startsWith('tiles3d') && !rel.startsWith('screenshots') && !rel.endsWith('.DS_Store');
});
// building tiles live once at /tiles/buildings (from the site export); app and map reach them through rewrites

fs.writeFileSync(path.join(dist, 'vercel.json'), JSON.stringify({
  cleanUrls: false,
  trailingSlash: true,
  rewrites: [
    { source: '/app/tiles/:path*', destination: '/tiles/:path*' },
    { source: '/map/tiles3d/:path*', destination: '/tiles/buildings/:path*' },
    { source: '/app/:path((?!assets/|data/|icons/|.*\\.[a-z0-9]+$).*)', destination: '/app/index.html' },
  ],
  headers: [
    { source: '/(.*)\\.(glb|pbf|mp4|webp|jpg|png)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    { source: '/(.*)\\.pbf', headers: [{ key: 'Content-Type', value: 'application/x-protobuf' }] },
  ],
}, null, 2));

const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
console.log(`dist: ${(size(dist) / 1e6).toFixed(1)} MB, ${count(dist)} files`);
