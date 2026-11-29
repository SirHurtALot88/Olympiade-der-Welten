// KADERKARTEN-FIGUREN (Sichtpruefung Zeitfahren 28.11., docs/design/zeitfahren-laenger-28-11.md Abschnitt 6): je Kaderkarte der
// Motor-Seite Portrait-Zustand und deckende Pixel der Figur-Leinwand, 2 / 8 / 20 s nach dem Start. VERZOEG=<ms> verzoegert jedes
// Figurenbild (langsames Laden nachstellen). Aufruf (unter flock /tmp/oly-aufnahme.lock):
//   VERZOEG=3000 node scripts/pruefe-kaderkarten-figuren.mjs <disziplin> [engine-alt.js]
// Erwartung: nach 20 s dieselben Zahlen wie ohne Verzoegerung (jede Karte zeigt die PixelLab-Figur).
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(W, "public");
const ALT = process.argv[3] || null;
const DISZ = process.argv[2] || "time-trial";
const VERZOEG = Number(process.env.VERZOEG || 0);   // ms kuenstliche Verzoegerung je Figurenbild
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ttf": "font/ttf", ".webp": "image/webp", ".svg": "image/svg+xml" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    const sende = () => {
      try {
        if (statSync(p).isDirectory()) p = path.join(p, "index.html");
        res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
        if (ALT && p.endsWith("battle-mode.engine.js")) res.end(readFileSync(ALT)); else createReadStream(p).pipe(res);
      } catch { res.writeHead(404); res.end(); }
    };
    if (VERZOEG && url.pathname.includes("/sprites/figuren/")) setTimeout(sende, VERZOEG); else sende();
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const karten = () => [...document.querySelectorAll(".kk")].map((k) => {
  const c = k.querySelector("canvas");
  let deckend = null;
  if (c) { try { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; deckend = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 16) deckend++; } catch (e) { deckend = "gesperrt"; } }
  const p = k.querySelector(".portraet");
  return [k.querySelector("b")?.textContent, p ? (p.classList.contains("hat") ? "bild" : "kuerzel") : "-", c ? deckend : "keine Leinwand"];
});
try {
  const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await seite.addInitScript(() => { window.AudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await seite.evaluate((d) => window.__arena.setDisc(d), DISZ);
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.evaluate(() => document.getElementById("play").click());
  for (const s of [2, 8, 20]) {
    await seite.waitForTimeout(s === 2 ? 2000 : s === 8 ? 6000 : 12000);
    console.log(`t+${s}s`, JSON.stringify(await seite.evaluate(karten)), JSON.stringify(await seite.evaluate(() => { const f = window.__arena.figurenStand(); return { alle: f.alle, n: f.n }; })));
  }
} finally { await browser.close(); server.close(); }
