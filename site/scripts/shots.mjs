// Screenshots of every chapter: node scripts/shots.mjs <url> <outdir> <w> <h> <mobile 0|1> [prefix]
// Uses the scratchpad CDP helper (headless Chrome). Scrolls each chapter's middle to the screen's middle.
import { launch } from "/private/tmp/claude-501/-Users-khalid-Downloads/0f972ab7-65c2-4d40-98cc-eef08f56f6ef/scratchpad/cdp.mjs";
import fs from "node:fs";
const [, , url, out, w, h, mob, prefix = ""] = process.argv;
fs.mkdirSync(out, { recursive: true });
const b = await launch(+w, +h, mob === "1");
await b.goto(url);
await b.waitFor("document.body && document.body.classList.contains('ready')", 40000);
await b.wait(4000);
const targets = [
  ["01-hero", ".story [data-ch]", 0], ["02-egypt", ".story [data-ch]", 1], ["03-cairo", ".story [data-ch]", 2],
  ["04-handoff", ".handoff", -1],
  ["05-city-train", ".city [data-ch]", 0], ["06-city-walk", ".city [data-ch]", 1], ["07-city-circle", ".city [data-ch]", 2],
  ["08-city-demand", ".city [data-ch]", 3], ["09-city-streets", ".city [data-ch]", 4], ["10-city-points", ".city [data-ch]", 5],
  ["11-solution-1", ".sol-step", 0], ["12-solution-3", ".sol-step", 2], ["13-app", ".appdemo", -2], ["14-business", ".business", -2],
  ["15-business-2", ".c-uni", -1], ["16-rollout", ".rollout", -1], ["17-cta", ".cta", -2],
];
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const [name, sel, i] of targets) {
  if (only && !only.test(name)) continue;
  await b.ev(`(() => { const els = document.querySelectorAll(${JSON.stringify(sel)}); const el = els[Math.max(0, ${i})];
    const r = el.getBoundingClientRect(); const top = r.top + scrollY;
    const y = ${i} === -2 ? top - 40 : ${i} === -1 ? top + r.height / 2 - innerHeight / 2 : top + r.height / 2 - innerHeight / 2;
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); })()`);
  await b.wait(name.startsWith("0") && name >= "05" ? 5500 : 2500);
  await b.shot(`${out}/${prefix}${name}.png`);
}
console.log(b.logs.filter((l) => !/favicon|Download the React DevTools|HMR|Fast Refresh/.test(l)).join("\n"));
b.close();
