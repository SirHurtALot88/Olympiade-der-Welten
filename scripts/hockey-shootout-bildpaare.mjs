// BILDPAARE MOCKUP | MOTOR (Hockey-Shootout, 29.11., docs/design/hockey-shootout-bau-29-11.md): legt je Ansicht die Mockup-Aufnahme
// (docs/design/hockey-shootout-29-11/) neben die Aufnahme der Motor-Seite (scripts/screenshot-hockey-shootout.mjs) und schreibt
// docs/design/hockey-shootout-bau-29-11/paar-*.jpg.  flock /tmp/oly-aufnahme.lock node scripts/hockey-shootout-bildpaare.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const B = process.argv[2]; if (!B) throw new Error("Nutzung: node scripts/hockey-shootout-bildpaare.mjs <ordner mit den Motor-Aufnahmen>");
const Z = path.join(W, "docs/design/hockey-shootout-bau-29-11");
mkdirSync(Z, { recursive: true });
const M = path.join(W, "docs/design/hockey-shootout-29-11");
const paare = [
  ["paar-lauf-1920", path.join(M, "01-runde-1920.jpg"), path.join(B, "team-6v6-1920-lauf-cv.jpg"), "laufende Runde (Fenster 5 von 10)"],
  ["paar-tor-1920", path.join(M, "04-tor-1920.jpg"), path.join(B, "team-6v6-1920-tor-cv.jpg"), "Tor"],
  ["paar-parade-1920", path.join(M, "05-parade-1920.jpg"), path.join(B, "team-6v6-1920-parade-cv.jpg"), "Parade"],
  ["paar-ansage-1920", path.join(M, "06-ansage-1920.jpg"), path.join(B, "team-6v6-1920-ansage-cv.jpg"), "Ansage vor dem Fenster"],
  ["paar-endstand-1920", path.join(M, "07-endstand-1920.jpg"), path.join(B, "team-6v6-1920-ende.jpg"), "Endstand"],
  ["paar-solo-1920", path.join(M, "10-solo-1920.jpg"), path.join(B, "solo-6v6-1920-lauf-cv.jpg"), "Solo-Duelle, laufend"],
  ["paar-solo-endstand-1920", path.join(M, "11-solo-endstand-1920.jpg"), path.join(B, "solo-6v6-1920-ende.jpg"), "Solo-Duelle, Endstand"],
  ["paar-lauf-2560", path.join(M, "02-runde-2560.jpg"), path.join(B, "team-6v6-2560-lauf-cv.jpg"), "laufende Runde, 2560×1440"],
  ["paar-lauf-1710", path.join(M, "03-runde-1710.jpg"), path.join(B, "team-6v6-1710-lauf-cv.jpg"), "laufende Runde, 1710×1112"],
];
const fest = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch(fest ? { executablePath: fest } : {});
const seite = await browser.newPage({ viewport: { width: 2400, height: 760 } });
const b64 = (p) => "data:image/jpeg;base64," + readFileSync(p).toString("base64");
for (const [name, a, b, titel] of paare) {
  await seite.setContent(`<html><body style="margin:0;background:#11151c;color:#e8edf3;font:600 18px 'Barlow Condensed',Arial">
  <div style="display:flex;gap:16px;padding:12px">
   <figure style="margin:0;flex:1"><figcaption>Mockup (hockey-shootout-29-11.html) · ${titel}</figcaption><img src="${b64(a)}" style="width:100%"></figure>
   <figure style="margin:0;flex:1"><figcaption>Motor (battle-mode.html, Shootout) · ${titel}</figcaption><img src="${b64(b)}" style="width:100%"></figure>
  </div></body></html>`);
  await seite.waitForTimeout(200);
  const h = await seite.evaluate(() => document.body.scrollHeight);
  await seite.setViewportSize({ width: 2400, height: h });
  await seite.screenshot({ path: path.join(Z, name + ".jpg"), type: "jpeg", quality: 78 });
  console.log(name);
}
await browser.close();
