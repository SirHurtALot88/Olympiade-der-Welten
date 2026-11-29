// Bildfolge Battlefield-Vierer-Pod (Sichtpruefung 28.11.). Spielt per Sonden-Ticks und nimmt je Zielzeit
// den Canvas auf. Nutzung: node scripts/screenshot-battlefield-sicht.mjs <ausgabeordner> <je-seite> [zeiten,kommagetrennt] [saat] [format]
// Dazu schreibt es spur-k<K>.json (Pod-Stand je Frame).
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const fest = process.env.OLY_CHROMIUM_PFAD || "";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };
const [ordner, jeSeiteT, zeitenT, saatT, formatT] = process.argv.slice(2);
const K = Number(jeSeiteT || 4);
const ZEITEN = (zeitenT || "2,10,20,30,40,50,60,70,80").split(",").map(Number);
const SAAT = Number(saatT || 4242);
const FORMAT = formatT || "domination5frei";
mkdirSync(ordner, { recursive: true });
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const teams = [
  { name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
  { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast },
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
const browser = await chromium.launch(fest && existsSync(fest) ? { executablePath: fest } : {});
const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
const fehler = [];
seite.on("pageerror", (e) => fehler.push(String(e)));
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
const spur = [];
for (const z of ZEITEN) {
  const stand = await seite.evaluate((ziel) => {
    const A = window.__arena;
    for (let i = 0; i < 2000; i += 1) { const s = A.battlefieldPodStand(); if (!s || s.t >= ziel || s.done) break; A.sondenLauf(10); }
    const s = A.battlefieldPodStand();
    return s ? { t: s.t, done: s.done, punkte: s.punkte.map(Math.round) } : null;
  }, z);
  await seite.waitForTimeout(400);
  const name = `k${K}-t${String(Math.round(stand?.t ?? z)).padStart(2, "0")}.png`;
  await (await seite.$("#cv")).screenshot({ path: path.join(ordner, name) });
  console.log(name, JSON.stringify(stand));
  spur.push({ name, stand });
  if (stand?.done) break;
}
writeFileSync(path.join(ordner, `spur-k${K}.json`), JSON.stringify(spur));
if (fehler.length) console.log("Seitenfehler:", fehler.join("\n"));
await browser.close(); server.close();
