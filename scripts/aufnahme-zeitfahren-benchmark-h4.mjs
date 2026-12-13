// Aufnahmen fuer docs/design/zeitfahren-benchmark-h4-13-12: die drei gestellten Momente des Mockups bei 1920x1080.
//   python3 -m http.server 8733 --directory public &
//   flock -w 1800 /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-benchmark-h4.mjs <Ordner> [basis-url]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const aus = process.argv[2] || "docs/design/zeitfahren-benchmark-h4-13-12";
const basis = (process.argv[3] || "http://127.0.0.1:8733") + "/mockups/zeitfahren-benchmark-h4-13-12.html";
const exe = process.env.OLY_CHROME || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
fs.mkdirSync(aus, { recursive: true });
// Moment, Zeitpunkt im Moment (s), Dateiname
const BILDER = (process.env.BILDER ? JSON.parse(process.env.BILDER) : [
  ["rempler", 1.75, "1a-rempler-stoss"], ["rempler", 2.55, "1b-rempler-pfiff-zeitstrafe"], ["rempler", 3.9, "1c-rempler-folge"],
  ["duell", 1.5, "2a-duell-windschatten"], ["duell", 2.6, "2b-duell-konter"], ["duell", 6.4, "2c-duell-ueberholt"],
  ["comeback", 1.4, "3a-comeback-knapp"], ["comeback", 3.6, "3b-comeback-ansage"],
]);
let fehler = 0;
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: +(process.env.BREITE || 1920), height: +(process.env.HOEHE || 1080) } });
p.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); });
p.on("console", (m) => { if (m.type() === "error") { fehler++; console.log("[console.error]", m.text()); } });
await p.goto(`${basis}?m=rempler&pause=1&still=1`);
await p.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
for (const [m, tau, name] of BILDER) {
  // kurz vorlaufen lassen, damit Blickrichtung und Pose aus der Bewegung stimmen, dann am Zeitpunkt anhalten
  await p.evaluate(`__oly.moment(${JSON.stringify(m)},${Math.max(0, tau - 0.5)}); __oly.Z.play=true;`);
  await p.waitForFunction(`__oly.Z.T-__oly.MOM.akt.T0>=${tau}`, null, { timeout: 20000 });
  await p.evaluate(`__oly.Z.play=false; __oly.Z.T=__oly.MOM.akt.T0+${tau};`);
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(aus, `${name}-${process.env.BREITE || 1920}.jpg`), type: "jpeg", quality: 90 });
  console.log(name);
}
await b.close();
console.log("Konsolenfehler:", fehler);
process.exit(fehler ? 1 : 0);
