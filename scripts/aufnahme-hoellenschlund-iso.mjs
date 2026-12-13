// Aufnahmen fuer docs/design/hoellenschlund-iso-13-12: je Fassung 1920x1080 und 2560x1440 bei Start, Einholen, Schlucht, dazu je ein Video.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-hoellenschlund-iso.mjs <Ordner> [basis-url]
// Fassung D: FASSUNGEN=5 (Standard bleibt 1,2,3).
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
const FASSUNG = { 1: "A-kachel", 2: "B-mixed", 3: "C-gemalt", 4: "B-iso", 5: "D-wege" };
const ZEITEN = { start: 3, einholen: 20, schlucht: 28 };
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  for (const v of (process.env.FASSUNGEN || "1,2,3").split(",").map(Number)) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on("pageerror", (e) => console.log("[pageerror]", e.message));
    for (const [name, t] of Object.entries(ZEITEN)) {
      await p.goto(`${basis}?v=${v}&t=${t}&pause=1`);
      await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
      await p.evaluate(`__oly.setT(${t})`);
      await p.waitForTimeout(600);
      await p.screenshot({ path: path.join(aus, `${FASSUNG[v]}-${name}-${w}.jpg`), type: "jpeg", quality: 90 });
    }
    await p.close();
  }
}
// Videos: 1280x720, etwa 19 s ab t = 17 s (Einholen, Schnitt, Schlucht)
for (const v of (process.env.FASSUNGEN || "1,2,3").split(",").map(Number)) {
  const dir = path.join(aus, "_video" + v);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
  const p = await ctx.newPage();
  await p.goto(`${basis}?v=${v}&t=17`);
  await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
  await p.waitForTimeout(19500);
  await ctx.close();
  const f = fs.readdirSync(dir).find((x) => x.endsWith(".webm"));
  fs.renameSync(path.join(dir, f), path.join(aus, `video-${FASSUNG[v]}.webm`));
  fs.rmdirSync(dir);
}
await b.close();
