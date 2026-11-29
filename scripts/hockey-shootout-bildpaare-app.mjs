// BILDPAARE MOCKUP | APP (Hockey-Shootout, Sichtpruefung in der echten Arena, docs/design/hockey-shootout-bau-29-11.md); Aufnahmen siehe Bau-Doku.
// (docs/design/hockey-shootout-29-11/) neben die Aufnahme der Motor-Seite (scripts/screenshot-hockey-shootout.mjs) und schreibt
// docs/design/hockey-shootout-bau-29-11/app-paar-*.jpg.  flock /tmp/oly-aufnahme.lock node scripts/hockey-shootout-bildpaare.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const Z = path.join(W, "docs/design/hockey-shootout-bau-29-11");
mkdirSync(Z, { recursive: true });
const M = path.join(W, "docs/design/hockey-shootout-29-11");
const A = (process.argv[2] || "").replace(/\/?$/, "/"); if (!process.argv[2]) throw new Error("Nutzung: node scripts/hockey-shootout-bildpaare-app.mjs <ordner mit den App-Aufnahmen>");
const paare = [
  ["app-paar-lauf-1920", path.join(M, "01-runde-1920.jpg"), A + "d1--lauf-1920.png", "laufende Runde, 1920×1080"],
  ["app-paar-tor-2560", path.join(M, "04-tor-1920.jpg"), A + "e1--tor-2560.png", "Tor, 2560×1440"],
  ["app-paar-parade-2560", path.join(M, "05-parade-1920.jpg"), A + "e1--parade-2560.png", "Parade, 2560×1440"],
  ["app-paar-ansage-1710", path.join(M, "06-ansage-1920.jpg"), A + "e1--ansage-1710.png", "Ansage, 1710×1112"],
  ["app-paar-tor-1710-ohne-karten", path.join(M, "03-runde-1710.jpg"), A + "e1--ohnekarten-1710.png", "Tor, Spielerkarten aus (Taste S), 1710×1112"],
  ["app-paar-endstand-1920", path.join(M, "07-endstand-1920.jpg"), A + "d1--ende-1920.png", "Endstand Team-Score"],
  ["app-paar-solo-1920", path.join(M, "10-solo-1920.jpg"), A + "s1--lauf-1920.png", "Solo-Duelle, laufend"],
  ["app-paar-solo-endstand-1920", path.join(M, "11-solo-endstand-1920.jpg"), A + "s1--ende-1920.png", "Solo-Duelle, Endstand"],
];
const fest = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch(fest ? { executablePath: fest } : {});
const seite = await browser.newPage({ viewport: { width: 2400, height: 760 } });
const b64 = (p) => "data:image/"+(p.endsWith(".png")?"png":"jpeg")+";base64," + readFileSync(p).toString("base64");
for (const [name, a, b, titel] of paare) {
  await seite.setContent(`<html><body style="margin:0;background:#11151c;color:#e8edf3;font:600 18px 'Barlow Condensed',Arial">
  <div style="display:flex;gap:16px;padding:12px">
   <figure style="margin:0;flex:1"><figcaption>Mockup (hockey-shootout-29-11.html) · ${titel}</figcaption><img src="${b64(a)}" style="width:100%"></figure>
   <figure style="margin:0;flex:1"><figcaption>App (Arena, Shootout) · ${titel}</figcaption><img src="${b64(b)}" style="width:100%"></figure>
  </div></body></html>`);
  await seite.waitForTimeout(200);
  const h = await seite.evaluate(() => document.body.scrollHeight);
  await seite.setViewportSize({ width: 2400, height: h });
  await seite.screenshot({ path: path.join(Z, name + ".jpg"), type: "jpeg", quality: 78 });
  console.log(name);
}
await browser.close();
