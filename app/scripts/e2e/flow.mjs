// RAILHOP app end-to-end run (headless Chrome via puppeteer-core).
// usage: node rh-e2e.mjs <base> <outdir> <width> <height> <lang> [full|key]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const [, , BASE = 'http://localhost:5174/app', OUT = '.', W = '390', H = '844', LANG = 'en', LEVEL = 'full'] = process.argv;
const w = +W, h = +H;
const mobile = w < 800;
const tag = `${mobile ? 'phone' : 'desktop'}-${LANG}`;
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars'],
});
const ctx = await browser.createBrowserContext();
const errors = [];
const watch = (page, name) => {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${name}] console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[${name}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (!/openfreemap|favicon/.test(u)) errors.push(`[${name}] failed ${u} ${r.failure()?.errorText}`);
  });
};

const page = await ctx.newPage();
watch(page, 'app');
await page.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const shot = async (name, keep = true) => {
  if (!keep && LEVEL === 'key') return;
  n++;
  await page.screenshot({ path: `${OUT}/${tag}-${String(n).padStart(2, '0')}-${name}.png` });
};
const click = async (sel, timeout = 15000) => {
  await page.waitForSelector(sel, { visible: true, timeout });
  await page.click(sel);
};
const tiles = async () => {
  // wait until the map is idle (tiles loaded)
  await page.waitForFunction(() => document.querySelectorAll('.rh-marker').length > 0, { timeout: 30000 });
  await wait(3500);
};

await page.goto(`${BASE}/`, { waitUntil: 'networkidle2' });
await wait(600);
await shot('splash', false);
await page.waitForSelector(`[data-testid="lang-${LANG}"]`, { timeout: 10000 });
await wait(500);
await shot('language', false);
await click(`[data-testid="lang-${LANG}"]`);
await wait(900);
await shot('onboarding-1');
await click('[data-testid="ob-next"]');
await wait(700);
await shot('onboarding-2', false);
await click('[data-testid="ob-next"]');
await wait(700);
await shot('onboarding-3', false);
await click('[data-testid="ob-guest"]');
await page.waitForSelector('[data-testid="home"]');
await tiles();
await shot('home');

// Ops in a second tab (same browser context = same IndexedDB / BroadcastChannel)
const ops = await ctx.newPage();
watch(ops, 'ops');
await ops.setViewport({ width: 1440, height: 900 });
await ops.goto(`${BASE}/ops`, { waitUntil: 'networkidle2' });
await ops.waitForSelector('[data-testid="docked-GIU-DEMO"]');
const giuBefore = await ops.$eval('[data-testid="docked-GIU-DEMO"]', (e) => e.textContent);
const cbdBefore = await ops.$eval('[data-testid="avail-S132-A"]', (e) => e.textContent);
await page.bringToFront();

await click('[data-testid="search-bar"]');
await page.waitForSelector('[data-testid="search-input"]');
await page.type('[data-testid="search-input"]', 'GIU', { delay: 60 });
await wait(400);
await shot('search');
await click('[data-testid="result-giu"]');
await page.waitForSelector('[data-testid="opt-bike"]');
await wait(3500);
await shot('routes');
const closePop = async () => { await page.evaluate(() => document.querySelector('[data-testid="opt-walk"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await wait(400); };
await click('[data-testid="conditions-chip"]');
await wait(400);
await shot('routes-conditions', false);
await click('[data-testid="toggle-closure"]');
await closePop();
await wait(2200);
await shot('routes-closure');
await click('[data-testid="conditions-chip"]');
await wait(300);
await click('[data-testid="toggle-heat"]');
await closePop();
await wait(1000);
const heatReason = await page.$('[data-testid="reason-reason.heatBike"]');
await shot('routes-heat-unavailable');
await click('[data-testid="conditions-chip"]');
await wait(300);
await click('[data-testid="toggle-heat"]');
await click('[data-testid="toggle-closure"]');
await closePop();

await page.goto(`${BASE}/point/S132-A`, { waitUntil: 'networkidle2' });
await page.waitForSelector('[data-testid="point-detail"]');
await wait(3500);
await shot('point-detail');
await click('[data-testid="plan-giu"]');
await page.waitForSelector('[data-testid="book-bike"]');
await wait(800);
await click('[data-testid="book-bike"]');
await page.waitForSelector('[data-testid="quote"]');
await wait(1200);
await shot('quote');
await click('[data-testid="reserve"]');
await page.waitForSelector('[data-testid="countdown"]');
await wait(1500);
await shot('reservation');
await ops.bringToFront();
await wait(1500);
const cbdAfterBooking = await ops.$eval('[data-testid="avail-S132-A"]', (e) => e.textContent);
await page.bringToFront();

await click('[data-testid="go-scan"]');
await page.waitForSelector('[data-testid="simulate-scan"]');
await wait(600);
await shot('scan');
await click('[data-testid="simulate-scan"]');
await page.waitForSelector('[data-testid="unlock-state"]');
await wait(300);
await shot('unlocking', false);
await page.waitForSelector('[data-testid="ride"]', { timeout: 15000 });
await wait(9000);
await shot('ride');
await page.waitForSelector('[data-testid="return-bike"]', { timeout: 90000 });
await wait(1500);
await shot('ride-arrived', false);
await click('[data-testid="return-bike"]');
await page.waitForSelector('[data-testid="receipt"]', { timeout: 15000 });
await wait(1200);
await shot('receipt');

// Ops tab must have updated live after the return
await ops.bringToFront();
await wait(2000);
const giuAfter = await ops.$eval('[data-testid="docked-GIU-DEMO"]', (e) => e.textContent);
await ops.screenshot({ path: `${OUT}/${tag}-ops-after-return.png` });
await page.bringToFront();

await page.goto(`${BASE}/trips`, { waitUntil: 'networkidle2' });
await wait(1000);
await shot('trips');
await page.goto(`${BASE}/missions`, { waitUntil: 'networkidle2' });
await wait(1000);
await shot('missions', false);
await click('[data-testid="mission-claim"]');
await wait(600);
await click('[data-testid="mission-pickup"]');
await click('[data-testid="simulate-scan"]');
await page.waitForSelector('[data-testid="mission-deliver"]', { timeout: 15000 });
await wait(500);
await click('[data-testid="mission-deliver"]');
await page.waitForSelector('[data-testid="mission-posted"]', { timeout: 15000 });
await wait(1500);
await shot('missions-verified');
await page.goto(`${BASE}/wallet`, { waitUntil: 'networkidle2' });
await wait(1000);
const hop = await page.$eval('[data-testid="hop-available"]', (e) => e.textContent);
await shot('wallet');
await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle2' });
await wait(800);
await shot('profile', false);
await click('[data-testid="mode-owner"]');
await page.waitForSelector('[data-testid="owner-status"]');
await wait(1000);
await shot('owner');

await ops.bringToFront();
await wait(1500);
await ops.screenshot({ path: `${OUT}/${tag}-ops-final.png` });

console.log(JSON.stringify({ tag, heatReasonShown: !!heatReason, cbdBefore, cbdAfterBooking, giuBefore, giuAfter, opsUpdated: giuBefore !== giuAfter, hop, errors }, null, 1));
await browser.close();
