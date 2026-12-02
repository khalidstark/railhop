// Renders the fallback stills (no-WebGL / reduced motion) from the live stages of a running build:
// node scripts/stills.mjs <url>  →  public/stills/*.webp (via cwebp)
import { launch } from "/private/tmp/claude-501/-Users-khalid-Downloads/0f972ab7-65c2-4d40-98cc-eef08f56f6ef/scratchpad/cdp.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const url = process.argv[2];
const out = new URL("../public/stills/", import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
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
  const png = `/tmp/still-${name}.png`;
  if (sel) {
    const r = JSON.parse(await b.ev(`JSON.stringify(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect())`));
    const res = await b.send("Page.captureScreenshot", { format: "png", clip: { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 } });
    fs.writeFileSync(png, Buffer.from(res.result.data, "base64"));
  } else await b.shot(png);
  execFileSync("cwebp", ["-quiet", "-q", "78", png, "-o", `${out}${name}.webp`]);
};
await go(".story [data-ch]", 0, 2500); await save("globe");
await go(".city [data-ch]", 0, 1000);
await b.waitFor("document.querySelector('.city').dataset.mode === 'live'", 40000);
await b.wait(6000);
for (let i = 0; i < 6; i++) { await go(".city [data-ch]", i, 6000); await save(`city-${i}`); }
await go(".sol-step", 1, 3500); await save("solution", ".sol-sticky");
console.log(b.logs.join("\n"));
b.close();
