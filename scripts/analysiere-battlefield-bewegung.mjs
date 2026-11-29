// Bewegungsauswertung Battlefield-Pod (Sichtpruefung 28.11): liest je 0,1 s die Figurenpositionen aus der Motor-Seite
// und meldet Spruenge (Schritt > 3x Tempo), Zittern (Richtungswechsel in kurzer Folge), Stapeln (Abstand < 7 px
// zwischen zwei lebenden Figuren) und Stillstand je Figur. Nutzung:
//   node scripts/analysiere-battlefield-bewegung.mjs <je-seite> [saat] [format]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, createReadStream, statSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const fest = process.env.OLY_CHROMIUM_PFAD || "";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
const K = Number(process.argv[2] || 4), SAAT = Number(process.argv[3] || 4242), FORMAT = process.argv[4] || "domination5frei";
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const teams = [{ name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast }, { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast }];
const server = await new Promise((res) => {
  const s = createServer((req, r) => {
    const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    try { statSync(p); r.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(r); } catch { r.writeHead(404); r.end(); }
  });
  s.listen(0, "127.0.0.1", () => res(s));
});
const browser = await chromium.launch(fest && existsSync(fest) ? { executablePath: fest } : {});
const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
await seite.evaluate(({ teams, format, K, SAAT }) => {
  window.__arena.battlefieldPodAnzeigen({ teams, k: K, saat: SAAT, aufstellung: null, format });
  window.__arena.setDisc("battlefield");
}, { teams, format: FORMAT, K, SAAT });
await seite.click("#t2");
await sendungsrahmenAus(seite, { countdown: true, finale: false, nachlauf: false });
await seite.click("#play");
await warteAufAnpfiff(seite);
await seite.click("#play");
const reihe = await seite.evaluate(() => {
  const A = window.__arena, out = [];
  for (let i = 0; i < 1400; i += 1) {
    const s = A.battlefieldPodStand(); if (!s || s.done) break;
    out.push({ t: s.t, f: A.battlefieldFiguren() });
    A.sondenLauf(30);
  }
  return out;
});
await browser.close(); server.close();
const n = reihe[0].f.length, dt = 0.1;
const zBsp = [], sBsp = [];
let sprung = [], zitter = 0, stapel = 0, stapelFrames = 0, still = new Array(n).fill(0), bewegt = new Array(n).fill(0), lebend = new Array(n).fill(0);
const last = new Array(n).fill(null);
for (let i = 1; i < reihe.length; i += 1) {
  const a = reihe[i - 1].f, b = reihe[i].f;
  for (let j = 0; j < n; j += 1) {
    if (a[j].down || b[j].down) { last[j] = null; continue; }
    lebend[j] += 1;
    const dx = b[j].x - a[j].x, dy = b[j].y - a[j].y, d = Math.hypot(dx, dy);
    if (d > 170 * dt * 3) sprung.push({ t: reihe[i].t, n: b[j].n, side: b[j].side, d: Math.round(d) });
    if (d < 0.3) still[j] += 1; else bewegt[j] += 1;
    if (last[j] && d > 0.8 && Math.hypot(last[j].dx, last[j].dy) > 0.8 && (dx * last[j].dx + dy * last[j].dy) / (d * Math.hypot(last[j].dx, last[j].dy)) < -0.5) { zitter += 1; zBsp.push({ t: reihe[i].t, n: b[j].n, side: b[j].side, x: b[j].x, y: b[j].y }); }
    last[j] = d > 0.8 ? { dx, dy } : last[j];
  }
  let hat = false;
  for (let j = 0; j < n; j += 1) for (let m = j + 1; m < n; m += 1) {
    if (b[j].down || b[m].down) continue;
    if (Math.hypot(b[j].x - b[m].x, b[j].y - b[m].y) < 7) { stapel += 1; hat = true; sBsp.push({ t: reihe[i].t, a: b[j].n + "/" + b[j].side, b: b[m].n + "/" + b[m].side, x: b[j].x, y: b[j].y }); }
  }
  if (hat) stapelFrames += 1;
}
const stillAnteil = still.map((s, j) => lebend[j] ? s / lebend[j] : 0);
const bySide = [0, 1, 2, 3].map((s) => { const idx = reihe[0].f.map((f, j) => f.side === s ? j : -1).filter((j) => j >= 0); return +(idx.reduce((x, j) => x + stillAnteil[j], 0) / idx.length).toFixed(2); });
console.log(JSON.stringify({ k: K, saat: SAAT, format: FORMAT, frames: reihe.length, sekunden: reihe.at(-1).t, spruenge: sprung.length, spruengeBeispiele: sprung.slice(0, 8), zittern: zitter, stapelPaare: stapel, stapelFrames, stillAnteilJeSeite: bySide, stillMax: +Math.max(...stillAnteil).toFixed(2), zBsp: zBsp.slice(0, 12), sBsp: sBsp.slice(0, 12) }));
