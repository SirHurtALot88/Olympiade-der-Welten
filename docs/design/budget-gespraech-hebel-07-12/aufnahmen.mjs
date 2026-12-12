// Aufnahmen des Mockups public/mockups/budget-gespraech-hebel-07-12.html bei 1920x1080 und 2560x1440 (deviceScaleFactor 1).
// Aufruf: flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node docs/design/budget-gespraech-hebel-07-12/aufnahmen.mjs
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const hier = path.dirname(fileURLToPath(import.meta.url));
const wurzel = path.resolve(hier, "../../..");
const require = createRequire(process.env.OLY_NODE_MODULES ? path.join(process.env.OLY_NODE_MODULES, "x.js") : path.join(wurzel, "x.js"));
const { chromium } = require("playwright");
const seite = pathToFileURL(path.join(wurzel, "public/mockups/budget-gespraech-hebel-07-12.html")).href;
const BILDER = [
  ["1-vorschlag", "?still=1"],
  ["2-ehrgeizig-zusage", "?still=1&amb=100&inv=5&um=6"],
  ["3-angriff-gegenangebot", "?still=1&amb=110&rl=vorsichtig"],
  ["4-angriff-ausbalanciert", "?still=1&amb=110&rl=vorsichtig&geh=disz&inv=10&um=-8"],
  ["5-alles-gegenangebot", "?still=1&alles=1"],
  ["6-kassenwart-saison2", "?still=1&team=C-C&saison=2&amb=90&rl=eisern&geh=gross"],
];
const fest = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(fest ? { executablePath: fest } : {});
let fehler = 0;
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { fehler++; console.log("FEHLER", e.message); });
  for (const [name, q] of BILDER) {
    await page.goto(seite + q);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    // Pruefung: kein Seitenscroll, nichts abgeschnitten (Elemente mit verstecktem Ueberlauf).
    const bericht = await page.evaluate(() => {
      const de = document.documentElement, aus = [];
      if (de.scrollWidth > innerWidth || de.scrollHeight > innerHeight) aus.push("Seitenscroll");
      for (const e of document.querySelectorAll(".pan,.kb,.karte,.opt,.opt strong,.opt .txt,.opt .folge,.schalt .txt,.pk .hin,.wahl,.vfolgen,.gegen-v,.dtab,.hero")) {
        if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) aus.push(`${e.className}: ${e.textContent.trim().slice(0, 40)} (${e.scrollWidth}>${e.clientWidth} | ${e.scrollHeight}>${e.clientHeight})`);
      }
      return aus;
    });
    if (bericht.length) { fehler += bericht.length; console.log(`${name} ${w}:`, bericht); }
    await page.screenshot({ path: path.join(hier, `mockup-${name}-${w}.png`) });
  }
  await ctx.close();
}
await browser.close();
console.log(fehler ? `${fehler} Auffaelligkeiten` : "sauber");
