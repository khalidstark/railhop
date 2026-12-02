// Renders the fallback stills (no-WebGL / reduced motion) from the live stages of a running build:
// node scripts/stills.mjs <url>  →  public/stills/*.webp (via cwebp)
import { launch } from "./cdp.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const url = process.argv[2];
const out = new URL("../public/stills/", import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
// PNGs go to a private temp dir (created fresh, files written exclusively), removed at the end.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stills-"));
const b = await launch(1600, 1000, false);
await b.goto(url + "?clean=1");
await b.waitFor("document.body.classList.contains('ready')", 40000);
await b.wait(5000);
const go = async (sel, i, wait) => {
  await b.ev(`(() => { const el = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; const r = el.getBoundingClientRect();
    const y = r.top + scrollY + r.height / 2 - innerHeight / 2; window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); })()`);
  await b.wait(wait);
};
const save = async (name, sel) => {
  const png = path.join(tmp, `${name}.png`);
  if (sel) {
    const r = JSON.parse(await b.ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify({ x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }); })()`));
    const res = await b.send("Page.captureScreenshot", { format: "png", clip: { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 } });
    fs.writeFileSync(png, Buffer.from(res.result.data, "base64"), { flag: "wx" });
  } else {
    const res = await b.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(png, Buffer.from(res.result.data, "base64"), { flag: "wx" });
  }
  execFileSync("cwebp", ["-quiet", "-q", "78", png, "-o", `${out}${name}.webp`]);
};
await go(".story [data-ch]", 0, 2500); await save("s-0");
await go(".story [data-ch]", 1, 3000); await save("s-1");
await b.waitFor("document.querySelector('.story').dataset.map === 'ready'", 40000);
for (let i = 2; i < 10; i++) { await go(".story [data-ch]", i, i === 3 ? 2500 : 7000); await save(`s-${i}`); }
await go(".sol-step", 1, 6000); await save("solution", ".sol-sticky");
console.log(b.logs.join("\n"));
b.close();
fs.rmSync(tmp, { recursive: true, force: true });
