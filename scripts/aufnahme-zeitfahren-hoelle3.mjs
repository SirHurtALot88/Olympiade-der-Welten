// Aufnahmen des Mockups public/mockups/zeitfahren-hoelle-3-varianten-13-12.html (Chromium, 1920x1080, Faktor 1).
//   node scripts/aufnahme-zeitfahren-hoelle3.mjs <ausgabeordner> [variante ...]   (Standard: baukasten mittel hand, nach 2 s und 6 s; mehr Zeitpunkte per ZEITEN=2,6,10)
import { chromium } from "playwright";
import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, extname, resolve } from "node:path";
const wurzel = resolve(new URL("..", import.meta.url).pathname, "public");
const ziel = process.argv[2] || "/tmp/aufnahmen-hoelle3";
const vars = process.argv.slice(3).length ? process.argv.slice(3) : ["baukasten", "mittel", "hand"];
mkdirSync(ziel, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => {
  const p = join(wurzel, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(wurzel) || !existsSync(p)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); r.end(readFileSync(p));
}).listen(0);
const port = srv.address().port;
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const fehler = [];
for (const v of vars) {
  const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  seite.on("console", m => { if (m.type() === "error") fehler.push(v + ": " + m.text()); });
  seite.on("response", r => { if (r.status() >= 400) fehler.push(v + ": HTTP " + r.status() + " " + r.url()); });
  seite.on("pageerror", e => fehler.push(v + ": " + e.message));
  await seite.goto(`http://127.0.0.1:${port}/mockups/zeitfahren-hoelle-3-varianten-13-12.html?v=${v}${process.env.SAAT ? "&saat=" + process.env.SAAT : ""}`);
  await seite.waitForFunction(() => window.__zustand && window.__zustand.geladen, null, { timeout: 60000 });
  if (process.env.PANORAMA) {                           // Standbild der ganzen Etappe (ohne Läufer) als PNG
    const d = await seite.evaluate(() => window.__panorama());
    const { writeFileSync } = await import("node:fs");
    writeFileSync(join(ziel, `panorama-${v}${process.env.SAAT ? "-saat" + process.env.SAAT : ""}.png`), Buffer.from(d.split(",")[1], "base64"));
    await seite.close(); continue;
  }
  let t0 = 0;
  for (const t of (process.env.ZEITEN || "2,6").split(",").map(Number)) {
    await seite.waitForTimeout((t - t0) * 1000); t0 = t;
    await seite.screenshot({ path: join(ziel, `zeitfahren-${v}-${t}s.png`) });
    const r = await seite.evaluate(() => document.getElementById("rangliste").innerText.replace(/\n/g, " | "));
    console.log(v, t + "s Rang:", r);
  }
  await seite.close();
}
await browser.close(); srv.close();
console.log(fehler.length ? "KONSOLENFEHLER:\n" + fehler.join("\n") : "keine Konsolenfehler");
