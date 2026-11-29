// SICHTPRUEFUNG ZEITFAHREN LAENGER (28.11., docs/design/zeitfahren-laenger-28-11.md): Bildfolgen der Motor-Seite
// public/mockups/battle-mode.html (kein Dev-Server) an festen RENNZEITEN (Sim-Sekunden), je Zeitpunkt `--bilder` Aufnahmen im
// Abstand `--abstand` ms bei Tempo 1x. Zwischen den Zeitpunkten laeuft das Rennen auf 4x vor. Je Bild wird die Kamera-Sonde
// (window.__arena.zfProbe) mitgeschrieben: Zoom, Fokus, Fahrer im Bild (fahrend und im Kamera-Ausschnitt), dazu die HUD-Sonde
// des Fokus (window.__arena.hudErlebnis: Platz, Prognose, Abstand) -- als JSON neben den Bildern.
//
// Aufruf (unter flock /tmp/oly-aufnahme.lock, ein Browser zugleich):
//   node scripts/screenshot-zeitfahren-laenger.mjs <ordner> <praefix> [--viewport=1920x1080] [--zeiten=4,14,24,34]
//        [--bilder=4] [--abstand=700] [--engine-alt=<datei>] [--strecke=alt|lang]
// `--engine-alt` ersetzt battle-mode.engine.js beim Laden (Vorher-Stand, z.B. `git show origin/main:...`), `--strecke` setzt den
// Messhebel window.__arena.zeitfahrenStrecke vor dem Start.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [aus, praefix] = args.filter((a) => !a.startsWith("--"));
if (!aus || !praefix) { console.error("Nutzung: screenshot-zeitfahren-laenger.mjs <ordner> <praefix> [--viewport= --zeiten= --bilder= --abstand= --engine-alt= --strecke=]"); process.exit(1); }
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const ZEITEN = flag("zeiten", "4,14,24,34").split(",").map(Number);
const BILDER = Number(flag("bilder", 4)), ABSTAND = Number(flag("abstand", 700));
const ALT = flag("engine-alt", null), STRECKE = flag("strecke", null);
mkdirSync(aus, { recursive: true });

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      if (ALT && p.endsWith("battle-mode.engine.js")) res.end(readFileSync(ALT)); else createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});

// Kamera-Ausschnitt in Streckenanteilen (camView: links = clamp(cx*s - s/(2z)), Breite s/z) und wer darin faehrt.
const sonde = () => {
  const A = window.__arena, z = A.zfProbe();
  const breite = 1 / z.zoom, links = Math.max(0, Math.min(1 - breite, z.cx - breite / 2));
  const fahrend = z.laeufer.filter((u) => u.fertig == null && u.startT <= z.rennT);
  const imBild = fahrend.filter((u) => u.pos >= links && u.pos <= links + breite).map((u) => u.n);
  const h = A.hudErlebnis ? A.hudErlebnis() : null;
  const fok = z.laeufer.find((u) => u.id === z.fokus);
  const fokHud = h && fok ? h.spieler.find((s) => s.n === fok.n) : null;
  return { rennT: +z.rennT.toFixed(2), zoom: +z.zoom.toFixed(2), links: +links.toFixed(3), breite: +breite.toFixed(3), seite: z.seite,
    fokus: fok ? fok.n : null, fokusPos: fok ? +fok.pos.toFixed(3) : null, fahrend: fahrend.length, imBild,
    hud: fokHud ? fokHud.live : null, phase: h ? h.phase : null, stand: h ? h.stand : null, uhr: h ? h.uhr : null };
};

const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const protokoll = { viewport: `${VW}x${VH}`, engineAlt: !!ALT, strecke: STRECKE, bilder: [] };
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  if (STRECKE) await seite.evaluate((r) => window.__arena.zeitfahrenStrecke && window.__arena.zeitfahrenStrecke(r), STRECKE);
  await seite.evaluate(() => window.__arena.setDisc("time-trial"));
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  const t0 = Date.now();
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  for (const [zi, ziel] of ZEITEN.entries()) {
    const jetzt = await seite.evaluate(() => window.__arena.zfProbe().rennT);
    if (ziel - jetzt > 2) {
      await stelle("4×");
      await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel - 0.8, { timeout: 600000, polling: 50 });
      await stelle("1×");
    }
    await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel, { timeout: 600000, polling: 50 });
    for (let i = 0; i < BILDER; i++) {
      const tA = Date.now();
      const name = `${praefix}-t${String(ziel).padStart(2, "0")}-${i}.jpg`;
      await seite.screenshot({ path: path.join(aus, name), type: "jpeg", quality: 80 });
      protokoll.bilder.push({ name, zeitpunkt: zi, ...(await seite.evaluate(sonde)) });
      const rest = ABSTAND - (Date.now() - tA);
      if (rest > 0) await seite.waitForTimeout(rest);
    }
  }
  // Dauer bei 1x hochgerechnet: Rennende in Sim-s x Dehnung (die Uhr zeigt die gebuchte Zeit).
  await stelle("4×");
  await seite.waitForFunction(() => window.__arena.zfProbe().done, null, { timeout: 600000, polling: 100 });
  protokoll.rennEndeSim = await seite.evaluate(() => window.__arena.zfProbe().rennT);
  protokoll.wandzeitGesamtS = Math.round((Date.now() - t0) / 1000);
  const endbild = `${praefix}-ende.jpg`;
  await seite.waitForTimeout(4500);
  await seite.screenshot({ path: path.join(aus, endbild), type: "jpeg", quality: 80 });
  protokoll.ende = endbild;
} finally {
  await browser.close(); server.close();
}
writeFileSync(path.join(aus, `${praefix}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.bilder.map((b) => [b.name, b.rennT, b.zoom, b.fokus, b.imBild.length, b.hud && b.hud.platz])));
