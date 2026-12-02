// Generates PWA icons (PNG) from the RAILHOP logo SVG with sharp.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(app, 'public/icons');
fs.mkdirSync(out, { recursive: true });

const mark = `
  <path d="M18 45V21C18 17.2 22.8 15.6 25.1 18.6L38.9 45.4C41.2 48.4 46 46.8 46 43V19" stroke="#16B8A6" stroke-width="5" stroke-linecap="round"/>
  <circle cx="18" cy="45" r="5.5" fill="#FFFFFF"/>
  <circle cx="46" cy="19" r="5.5" fill="#4C85E8"/>`;
// "any" icon: rounded navy tile, full mark
const anySvg = fs.readFileSync(path.join(app, 'public/logo.svg'));
// maskable: full-bleed navy, mark scaled into the 80% safe zone
const maskSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" fill="#102A43"/>
  <g transform="translate(32 32) scale(0.72) translate(-32 -32)">${mark}</g></svg>`);

const jobs = [
  ['icon-192.png', anySvg, 192],
  ['icon-512.png', anySvg, 512],
  ['maskable-512.png', maskSvg, 512],
  ['maskable-192.png', maskSvg, 192],
  ['apple-touch-icon.png', maskSvg, 180],
];
for (const [name, svg, size] of jobs) {
  await sharp(svg, { density: 1200 }).resize(size, size).png().toFile(path.join(out, name));
  console.log('icon', name);
}
