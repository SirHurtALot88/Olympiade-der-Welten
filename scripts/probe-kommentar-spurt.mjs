// PROBE KOMMENTAR SPURT (20.12.): spielt ein ganzes Spurt-Rennen (klassisch, Hatz oder HYROX) der Motor-Seite public/mockups/battle-mode.html
// bei 1x, protokolliert jede WIRKLICHE Wiedergabe der Kommentar-Dateien und macht bei jedem Satzbeginn ein Bild. Pruefung: nie zwei Saetze
// zugleich, kein Satz doppelt, Ereignis-Saetze nur zu Ereignissen, die im Bild stehen (die Bilder sichtet der Mensch). Kein Dev-Server, kein Spielstand.
// Aufruf (unter flock /tmp/oly-aufnahme.lock): node scripts/probe-kommentar-spurt.mjs <ausgabeordner> [--format=klassisch|hatz|hyrox] [--max=300]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, createReadStream, statSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".ogg": "audio/ogg", ".webp": "image/webp", ".svg": "image/svg+xml" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [AUS] = args.filter((a) => !a.startsWith("--"));
const MAXS = +flag("max", "300");
const FORMAT = flag("format", "klassisch");
if (AUS) mkdirSync(AUS, { recursive: true });
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const protokoll = { format: FORMAT, konsole: [], bilder: [] };
let nr = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.exposeFunction("komSchnappschuss", async (url) => {
    const n = ++nr; const name = `satz-${String(n).padStart(2, "0")}.jpg`;
    try { if (AUS) await page.locator("#cv").screenshot({ path: path.join(AUS, name), type: "jpeg", quality: 72 }); protokoll.bilder.push({ n, url, name }); } catch (e) { /* nur Protokoll */ }
  });
  await page.addInitScript((f) => { window.__olyBahnFlags = { spurtFormat: f }; }, FORMAT);
  await page.addInitScript(() => {
    window.__komLog = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try {
        if (/\/audio\/kommentar\//.test(this.src) && !this.__logAn) {
          this.__logAn = true;
          const e = { url: new URL(this.src).pathname, start: Date.now(), ende: null, art: null };
          window.__komLog.push(e);
          if (/\/saetze\//.test(this.src)) window.komSchnappschuss(e.url);
          this.addEventListener("ended", () => { e.ende = Date.now(); e.art = "ended"; });
          this.addEventListener("pause", () => { if (e.ende == null) { e.ende = Date.now(); e.art = "pause"; } });
        }
      } catch (err) { /* nur Protokoll */ }
      return orig.apply(this, arguments);
    };
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
  });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("response", (r) => { if (r.status() >= 400) protokoll.konsole.push(r.status() + " " + r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, "")); });
  await page.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.kommentarProbe, null, { timeout: 60000 });
  await page.evaluate(() => window.__arena.setDisc("spurt"));
  await page.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(page, { countdown: true, finale: true, nachlauf: false });
  const t0 = Date.now();
  await page.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(page);
  while ((Date.now() - t0) / 1000 < MAXS) {
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => window.__arena.anpfiffStatus().done)) break;
  }
  await page.waitForTimeout(18000);   // Schlussworte ausklingen lassen
  protokoll.kommentar = await page.evaluate(() => window.__arena.kommentarProbe());
  protokoll.wiedergabe = await page.evaluate(() => window.__komLog);
  protokoll.dauerS = (Date.now() - t0) / 1000;
  await ctx.close();
} finally { await browser.close(); server.close(); }

const index = JSON.parse(readFileSync(path.join(PUBLIC, "audio/kommentar/saetze/index.json"), "utf8")).saetze;
const nachDatei = new Map(index.map((s) => ["/audio/kommentar/saetze/" + s.datei, s]));
const w = (protokoll.wiedergabe || []).map((e) => ({ ...e, satz: nachDatei.get(e.url) })).filter((e) => e.satz);
const t0 = w.length ? w[0].start : 0;
const zeilen = w.map((e) => ({ t: +((e.start - t0) / 1000).toFixed(1), bis: e.ende ? +((e.ende - t0) / 1000).toFixed(1) : null, id: e.satz.id, text: e.satz.text, ende: e.art }));
const probleme = [];
for (let i = 1; i < zeilen.length; i++) if (zeilen[i - 1].bis != null && zeilen[i].t < zeilen[i - 1].bis - 0.05) probleme.push(`Ueberlappung ${zeilen[i - 1].id} / ${zeilen[i].id}`);
const ids = zeilen.map((z) => z.id); if (new Set(ids).size !== ids.length) probleme.push("Satz doppelt gespielt");
protokoll.zeilen = zeilen; protokoll.probleme = probleme; delete protokoll.wiedergabe;
if (AUS) writeFileSync(path.join(AUS, "protokoll.json"), JSON.stringify(protokoll, null, 1) + "\n");
console.log("Format:", FORMAT, "Konsole:", JSON.stringify(protokoll.konsole.slice(0, 5)));
for (const z of zeilen) console.log(String(z.t).padStart(6), String(z.bis).padStart(6), z.id.padEnd(34), z.text);
console.log("Dauer s:", Math.round(protokoll.dauerS), "Saetze:", zeilen.length);
console.log(probleme.length ? "PROBLEME:\n" + probleme.join("\n") : "keine Probleme");
process.exit(probleme.length ? 1 : 0);
