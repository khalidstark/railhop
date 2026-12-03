// Screenshots of every chapter: node scripts/shots.mjs <url> <outdir> <w> <h> <mobile 0|1> [prefix]
// Uses the CDP helper in this folder (headless Chrome). Scrolls each chapter's middle to the screen's middle.
import { launch } from "./cdp.mjs";
import fs from "node:fs";
const [, , url, out, w, h, mob, prefix = ""] = process.argv;
fs.mkdirSync(out, { recursive: true });
const b = await launch(+w, +h, mob === "1");
await b.goto(url);
await b.waitFor("document.body && document.body.classList.contains('ready')", 40000);
await b.wait(4000);
const targets = [
  ["01-hero", ".story [data-ch]", 0], ["02-egypt", ".story [data-ch]", 1], ["03-line", ".story [data-ch]", 2], ["04-film", ".story [data-ch]", 3],
  ["05-train", ".story [data-ch]", 4], ["06-walk", ".story [data-ch]", 5], ["07-catchment", ".story [data-ch]", 6], ["08-demand", ".story [data-ch]", 7],
  ["09-streets", ".story [data-ch]", 8], ["10-points", ".story [data-ch]", 9],
  ["11-solution-1", ".sol-step", 0], ["12-solution-2", ".sol-step", 1], ["13-solution-3", ".sol-step", 2], ["14-app", ".appdemo", -2], ["15-business", ".business", -2],
  ["16-business-2", ".opt-grid", -2], ["16b-business-3", ".opt-how", -1], ["16c-blocks", ".blocks-h", -2], ["17-rollout", ".rollout", -1], ["18-cta", ".cta", -2],
];
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const [name, sel, i] of targets) {
  if (only && !only.test(name)) continue;
  await b.ev(`(() => { const els = document.querySelectorAll(${JSON.stringify(sel)}); const el = els[Math.max(0, ${i})];
    const r = el.getBoundingClientRect(); const top = r.top + scrollY;
    const y = ${i} === -2 ? top - 40 : ${i} === -1 ? top + r.height / 2 - innerHeight / 2 : top + r.height / 2 - innerHeight / 2;
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); })()`);
  await b.wait(name >= "03" && name <= "10" ? 5000 : 2500);
  await b.shot(`${out}/${prefix}${name}.png`);
}
console.log(b.logs.filter((l) => !/favicon|Download the React DevTools|HMR|Fast Refresh/.test(l)).join("\n"));
b.close();
