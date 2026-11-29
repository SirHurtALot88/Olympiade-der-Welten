// BILDFOLGEN FUER DIE SICHTPRUEFUNG (Basketball-Bau 28.11., docs/design/basketball-bau-28-11.md): die Motor-Seite
// (public/mockups/battle-mode.html, ohne Dev-Server, eigener kleiner Dateiserver) bei 1920x1080, Basketball mit dem
// Live-Kader (erste Paarung der Kader-Familie), je Szene mehrere Frames: Szene per window.__arena.szeneFeldspiel()
// gesucht, danach mit window.__arena.szeneSchritt() je `schritt` Sechzigstel weiter.
//
//   flock /tmp/oly-aufnahme.lock node scripts/screenshot-basketball-defense.mjs <zielordner> [--regel=puste] [--viewport=1920x1080]
//
// Szenen: Fast Break gegen Muede, Help Defense rotiert, Steal, Block, gestoerter Fehlwurf, Offensivfoul; dazu ein ganzes
// Seitenbild mit Boxscore (Team-Zeile, neue Spalten) nach dem Spielende.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const fest = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find((p) => existsSync(p)) || "";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg",
  ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf" };
const arg = (name, def) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${def}`).split("=")[1];
const ziel = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!ziel) { console.error("Nutzung: node scripts/screenshot-basketball-defense.mjs <zielordner> [--regel=puste]"); process.exit(1); }
const [VB, VH] = arg("viewport", "1920x1080").split("x").map(Number);
const REGEL = arg("regel", "");
const PRAEFIX = REGEL === "puste" ? "alt" : "neu";
mkdirSync(path.resolve(ziel), { recursive: true });
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten[0];

const SZENEN = [
  { name: "fastbreak-muede", situation: "muede", saat: 7, ab: 120, frames: 4, schritt: 14 },
  { name: "help-defense", situation: "hilfe", saat: 7, ab: 30, frames: 4, schritt: 10 },
  { name: "steal", situation: "steal", saat: 42, ab: 20, frames: 3, schritt: 12 },
  { name: "block", situation: "block", saat: 7, ab: 20, frames: 3, schritt: 12 },
  { name: "gestoert", situation: "gestoert", saat: 1, ab: 20, frames: 3, schritt: 12 },
  { name: "offensivfoul", situation: "offensivfoul", saat: 42, ab: 5, frames: 3, schritt: 12 },
];

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { statSync(p); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); }
    catch { res.writeHead(404); res.end(); }
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
let browser;
try {
  browser = await chromium.launch(fest ? { executablePath: fest } : {});
  const seite = await browser.newPage({ viewport: { width: VB, height: VH }, deviceScaleFactor: Number(arg("dpr", 2)) });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript(({ heim, gast }) => { window.__olyArenaKader = { heim, gast }; }, { heim: v.heim, gast: v.gast });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  await seite.evaluate((r) => { if (r) window.__arena.basketballRegel(r); window.__arena.setDisc("basketball"); }, REGEL || null);
  await seite.click("#t2");
  await seite.waitForTimeout(800);
  const verdeck = () => seite.evaluate(() => { for (const id of ["einlauf", "bbugcallout", "viertelpause", "hudEinblender"]) { const e = document.getElementById(id); if (e) e.hidden = true; } const c = document.querySelector(".ctrl"); if (c) c.style.visibility = "hidden"; });
  for (const sz of SZENEN) {
    // Seltene Momente (Offensivfoul): naechste Saat, bis die Szene im Spiel vorkommt.
    let erg = null;
    for (const saat of [sz.saat, 1, 3, 5, 11, 13, 17, 19, 23, 29]) {
      erg = await seite.evaluate(({ saat, situation, ab }) => window.__arena.szeneFeldspiel(saat, situation, ab), { ...sz, saat });
      if (erg.gefunden) { erg.saat = saat; break; }
    }
    await verdeck();
    await seite.waitForTimeout(1400); // Kamera schwenkt nach
    for (let f = 0; f < sz.frames; f++) {
      if (f > 0) { await seite.evaluate((n) => window.__arena.szeneSchritt(n), sz.schritt); await verdeck(); await seite.waitForTimeout(250); }
      const out = path.join(path.resolve(ziel), `${PRAEFIX}-${sz.name}-${f + 1}.png`);
      await (await seite.$("#cv")).screenshot({ path: out });
      const feed = await seite.evaluate(() => [...document.querySelectorAll("#feed div")].slice(0, 3).map((d) => d.textContent));
      console.log(`${out}  (gefunden=${erg.gefunden}, Saat ${erg.saat}, t=${erg.t}s) Ticker: ${JSON.stringify(feed)}`);
    }
  }
  // Endstand-Tafel (alle Boxscore-Spalten inkl. O/D, 3P, Gest, Stops, DFG%): ein Spiel bis zur Schlusssirene.
  await seite.evaluate(() => { const c = document.querySelector(".ctrl"); if (c) c.style.visibility = ""; window.__arena.szeneFeldspiel(7, "bis-zum-ende", 0); window.__arena.szeneSchritt(1); });
  await seite.waitForFunction(() => { const e = document.getElementById("endstand"); return e && !e.hidden; }, null, { timeout: 30000 })
    .catch(() => console.log("Endstand-Tafel nicht erschienen"));
  await seite.waitForTimeout(800);
  await (await seite.$("#cv")).screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-endstand-tafel.png`) });
  // Ganzes Seitenbild mit Boxscore nach Spielende (Team-Zeile, O/D, 3P, Gest, Stops, DFG%).
  await seite.evaluate(() => { window.__arena.szeneFeldspiel(7, "aufbau", 9999); window.__arena.szeneSchritt(1); });
  await verdeck();
  await seite.evaluate(() => { const c = document.querySelector(".ctrl"); if (c) c.style.visibility = ""; });
  await seite.waitForTimeout(600);
  const voll = path.join(path.resolve(ziel), `${PRAEFIX}-seite-boxscore-${VB}x${VH}.png`);
  await seite.screenshot({ path: voll });
  const box = await seite.$("#wertungBox");
  if (box) await box.screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-boxscore.png`) });
  console.log(voll, "Seitenfehler:", fehler.length ? fehler.slice(0, 3) : "keine");
} finally {
  if (browser) await browser.close();
  server.close();
}
