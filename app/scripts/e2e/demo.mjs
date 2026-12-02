// Guided demo (?demo=1): click Next through every coach mark.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , BASE = 'http://localhost:5174/app', OUT = 'rhdemo', W = '390', H = '844'] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
const mobile = +W < 800;
await page.setViewport({ width: +W, height: +H, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
await page.goto(`${BASE}/?demo=1`, { waitUntil: 'networkidle2' });
await page.waitForSelector('[data-testid="coach"]', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 4000));
const steps = [];
for (let i = 0; i < 20; i++) {
  const txt = await page.$eval('[data-testid="coach"] p', (e) => e.textContent);
  const path = await page.evaluate(() => location.pathname);
  steps.push(`${i + 2}: ${path} — ${txt}`);
  await page.screenshot({ path: `${OUT}/demo-${mobile ? 'phone' : 'desktop'}-${String(i + 2).padStart(2, '0')}.png` });
  const next = await page.$('[data-testid="coach-next"]');
  const label = await page.$eval('[data-testid="coach-next"]', (e) => e.textContent);
  await next.click();
  if (/Finish|إنهاء/.test(label)) break;
  await new Promise((r) => setTimeout(r, 3500));
}
const gone = !(await page.$('[data-testid="coach"]'));
console.log(JSON.stringify({ steps, closedAtEnd: gone, errors }, null, 1));
await browser.close();
