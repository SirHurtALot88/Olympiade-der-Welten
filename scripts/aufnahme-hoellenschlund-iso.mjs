// Aufnahmen fuer docs/design/hoellenschlund-iso-13-12: je Fassung 1920x1080 und 2560x1440 bei Start, Einholen, Schlucht, dazu je ein Video.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-hoellenschlund-iso.mjs <Ordner> [basis-url]
// Fassung D: FASSUNGEN=5 (Standard bleibt 1,2,3).
// Arena-HUD (13.12.): HUD=1 nimmt Stills "<Fassung>-hud-<szene>-<breite>.jpg" (still=1: ohne graue Demo-Leiste) und "video-<Fassung>-hud.webm"
// (ca. 20 s, dabei werden die Blaetter Leistung und Tabelle kurz eingeblendet) auf. Konsolenfehler und pageerror werden gezaehlt und am Ende gemeldet.
//   FASSUNGEN=5 HUD=1 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-hoellenschlund-iso.mjs <Ordner> [basis-url]
// Der Basis-URL zeigt auf einen statischen Server, der public/ ausliefert (z. B. python3 -m http.server 8731 --directory public).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const aus = process.argv[2] || "docs/design/hoellenschlund-iso-13-12";
const basis = (process.argv[3] || "http://127.0.0.1:8731") + "/mockups/hoellenschlund-iso-13-12.html";
const exe = process.env.OLY_CHROME || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
fs.mkdirSync(aus, { recursive: true });
const HUD = process.env.HUD === "1";
const FASSUNG = HUD ? { 1: "A", 2: "B", 3: "C", 4: "B-iso", 5: "D" } : { 1: "A-kachel", 2: "B-mixed", 3: "C-gemalt", 4: "B-iso", 5: "D-wege" };
const NAME = (v, name, w) => HUD ? `${FASSUNG[v]}-hud-${name}-${w}.jpg` : `${FASSUNG[v]}-${name}-${w}.jpg`;
const STILL = HUD ? "&still=1" : "";
let fehler = 0;
const melde = (p) => { p.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); }); p.on("console", (m) => { if (m.type() === "error") { fehler++; console.log("[console.error]", m.text()); } }); };
const ZEITEN = { start: 3, einholen: 20, schlucht: 28 };
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  for (const v of (process.env.FASSUNGEN || "1,2,3").split(",").map(Number)) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    melde(p);
    for (const [name, t] of Object.entries(ZEITEN)) {
      await p.goto(`${basis}?v=${v}&t=${t}&pause=1${STILL}`);
      await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
      await p.evaluate(`__oly.setT(${t})`);
      await p.waitForTimeout(600);
      await p.screenshot({ path: path.join(aus, NAME(v, name, w)), type: "jpeg", quality: 90 });
    }
    await p.close();
  }
}
// Videos: 1280x720, etwa 19 s ab t = 17 s (Einholen, Schnitt, Schlucht)
for (const v of (process.env.FASSUNGEN || "1,2,3").split(",").map(Number)) {
  const dir = path.join(aus, "_video" + v);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
  const p = await ctx.newPage();
  melde(p);
  await p.goto(`${basis}?v=${v}&t=17${STILL}`);
  await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
  if (HUD) { // 20 s: 9 s Lauf, dann Blatt Leistung (4 s), Blatt Tabelle (4 s), zu
    await p.waitForTimeout(9000); await p.keyboard.press("3");
    await p.waitForTimeout(4000); await p.keyboard.press("2");
    await p.waitForTimeout(4000); await p.keyboard.press("Escape");
    await p.waitForTimeout(3000);
  } else await p.waitForTimeout(19500);
  await ctx.close();
  const f = fs.readdirSync(dir).find((x) => x.endsWith(".webm"));
  fs.renameSync(path.join(dir, f), path.join(aus, HUD ? `video-${FASSUNG[v]}-hud.webm` : `video-${FASSUNG[v]}.webm`));
  fs.rmdirSync(dir);
}
console.log(`Konsolenfehler und pageerror: ${fehler}`);
await b.close();
