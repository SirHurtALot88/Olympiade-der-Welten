// Aufnahmen fuer docs/design/tdm-benchmark-13-12: sieben Szenen des TDM-Benchmark-Mockups bei 1920x1080, Totale und Support zusaetzlich bei 2560x1440.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-benchmark-mockup.mjs <Ordner> [basis-url] [zweiter Ordner]
// Der Basis-URL zeigt auf einen statischen Server, der public/ ausliefert (z. B. python3 -m http.server 8732 --directory public).
// still=1 blendet die graue Demo-Leiste aus. Konsolenfehler und pageerror werden gezaehlt und am Ende gemeldet.
// SZENEN=2,3 nimmt nur einzelne Szenen auf.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const aus = process.argv[2] || "docs/design/tdm-benchmark-13-12";
const basis = (process.argv[3] || "http://127.0.0.1:8732") + "/mockups/tdm-benchmark-13-12.html";
const kopie = process.argv[4] || "";
fs.mkdirSync(aus, { recursive: true });
if (kopie) fs.mkdirSync(kopie, { recursive: true });
const SZENEN = { 1: "1-anpfiff", 2: "2-mittelphase", 3: "3-support", 4: "4-dreck", 5: "5-eingriff", 6: "6-schlussphase", 7: "7-last-team-standing" };
const GROSS = new Set(["1", "3"]);
const nur = (process.env.SZENEN || "").split(",").filter(Boolean);
let fehler = 0;
const melde = (p) => { p.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); }); p.on("console", (m) => { if (m.type() === "error") { fehler++; console.log("[console.error]", m.text()); } }); };
const b = await chromium.launch();
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  melde(p);
  for (const [nr, name] of Object.entries(SZENEN)) {
    if (nur.length && !nur.includes(nr)) continue;
    if (w === 2560 && !GROSS.has(nr)) continue;
    await p.goto(`${basis}?s=${nr}&still=1`);
    await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
    await p.waitForTimeout(400);
    const datei = `tdm-${name}-${w}.jpg`;
    await p.screenshot({ path: path.join(aus, datei), type: "jpeg", quality: 88 });
    if (kopie) fs.copyFileSync(path.join(aus, datei), path.join(kopie, datei));
    const scroll = await p.evaluate("document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight");
    if (scroll) { fehler++; console.log("[seitenscroll]", datei); }
  }
  await p.close();
}
console.log(`Konsolenfehler, pageerror, Seitenscroll: ${fehler}`);
await b.close();
