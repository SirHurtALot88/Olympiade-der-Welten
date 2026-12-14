// PROBE KOMMENTAR-FUELLER (13.12.): spielt ein ganzes Zeitfahren der Motor-Seite public/mockups/battle-mode.html bei 1× (Fueller sprechen
// ueber 1,5× nicht) und protokolliert jede WIRKLICHE Wiedergabe der Kommentar-Dateien (Start, Ende, Abbruch). Danach Pruefung der Regeln:
// Fueller nie ueber einer Meldung, Mindestabstand, Ruhe vor dem Fueller, Obergrenzen, Wechselreden ganz. Kein Dev-Server, kein Spielstand.
// Aufruf (unter flock /tmp/oly-aufnahme.lock): node scripts/probe-kommentar-fueller.mjs <ausgabe.json> [--max=240]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, createReadStream, statSync, writeFileSync } from "node:fs";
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
const MAXS = +flag("max", "260");
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const protokoll = { konsole: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    window.__komLog = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try {
        if (/\/audio\/kommentar\//.test(this.src) && !this.__logAn) {
          this.__logAn = true;
          const e = { url: new URL(this.src).pathname, start: Date.now(), ende: null, art: null };
          window.__komLog.push(e);
          this.addEventListener("ended", () => { e.ende = Date.now(); e.art = "ended"; });
          this.addEventListener("pause", () => { if (e.ende == null) { e.ende = Date.now(); e.art = "pause"; } });
        }
      } catch (err) { /* nur Protokoll */ }
      return orig.apply(this, arguments);
    };
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("response", (r) => { if (r.status() >= 400) protokoll.konsole.push(r.status() + " " + r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, "")); });
  await page.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.kommentarProbe, null, { timeout: 60000 });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(page, { countdown: true, finale: true, nachlauf: false });
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  const t0 = Date.now();
  await page.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(page);
  while ((Date.now() - t0) / 1000 < MAXS) {
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => window.__arena.zfProbe().done)) break;
  }
  await page.waitForTimeout(20000);   // Schlussworte ausklingen lassen
  protokoll.kommentar = await page.evaluate(() => window.__arena.kommentarProbe());
  protokoll.wiedergabe = await page.evaluate(() => window.__komLog);
  protokoll.dauerS = (Date.now() - t0) / 1000;
  await ctx.close();
} finally { await browser.close(); server.close(); }

// ---- Auswertung --------------------------------------------------------------------------------------
const index = JSON.parse(readFileSync(path.join(PUBLIC, "audio/kommentar/saetze/index.json"), "utf8")).saetze;
const nachDatei = new Map(index.map((s) => ["/audio/kommentar/saetze/" + s.datei, s]));
const w = (protokoll.wiedergabe || []).map((e) => ({ ...e, satz: nachDatei.get(e.url) })).filter((e) => e.satz);
const t0 = w.length ? w[0].start : 0;
const art = (e) => e.satz.ereignis;
const istFueller = (e) => /^(fue_|allg_fueller|allg_wechselrede|zf_wechselrede|hs_dj_|hs_silas_ansage)/.test(art(e));
const zeilen = w.map((e) => ({ t: +((e.start - t0) / 1000).toFixed(1), bis: e.ende ? +((e.ende - t0) / 1000).toFixed(1) : null, id: e.satz.id, art: art(e), fueller: istFueller(e), ende: e.art }));
const probleme = [];
// 1. Ueberlappung: nie zwei Dateien zugleich (ausser Abbruch-Ausblenden, das ist ein pause-Ende)
for (let i = 1; i < zeilen.length; i++) if (zeilen[i - 1].bis != null && zeilen[i].t < zeilen[i - 1].bis - 0.05) probleme.push(`Ueberlappung ${zeilen[i - 1].id} / ${zeilen[i].id}`);
// 2. Ein Fueller, der durch eine Meldung abgebrochen wurde, ist erlaubt; ein Fueller darf aber nie nach einer Meldung weniger als 6,5 s spaeter anfangen
const gruppen = [];   // Saetze (Wechselreden und Name+Satz = eine Aeusserung) -> Fueller/Ereignis-Aeusserungen
for (const z of zeilen) { const l = gruppen[gruppen.length - 1]; const paar = l && l.art === z.art && /wechselrede/.test(z.art) && z.t - l.bis < 1.5; if (paar) { l.bis = z.bis; l.ids.push(z.id); } else gruppen.push({ ...z, ids: [z.id] }); }
for (let i = 1; i < gruppen.length; i++) {
  const g = gruppen[i], v = gruppen[i - 1];
  if (g.fueller && v.bis != null && g.t - v.bis < 6.5) probleme.push(`Fueller ${g.ids[0]} nur ${(g.t - v.bis).toFixed(1)} s nach ${v.ids[0]}`);
}
const fuell = gruppen.filter((g) => g.fueller && !/^hs_/.test(g.art)), halle = gruppen.filter((g) => /^hs_(dj|silas_ansage)/.test(g.art));
for (let i = 1; i < fuell.length; i++) if (fuell[i].t - (fuell[i - 1].bis ?? fuell[i - 1].t) < 21.5 && fuell[i - 1].ende === "ended") probleme.push(`Fueller zu dicht: ${fuell[i - 1].ids[0]} -> ${fuell[i].ids[0]}`);
if (fuell.length > 6) probleme.push(`zu viele Fueller: ${fuell.length}`);
if (halle.length > 3) probleme.push(`zu viele Hallen-Einwuerfe: ${halle.length}`);
for (let i = 1; i < halle.length; i++) if (halle[i].t - halle[i - 1].t < 59) probleme.push(`Hallen-Einwuerfe zu dicht: ${halle[i - 1].ids[0]} -> ${halle[i].ids[0]}`);
// 3. Wechselreden immer als ganzes Paar (ausser abgebrochen)
for (let i = 0; i < gruppen.length; i++) { const g = gruppen[i], n = gruppen[i + 1]; if (/wechselrede/.test(g.art) && g.ids.length < 2 && g.ende === "ended" && n && n.t - g.bis > 2) probleme.push(`Wechselrede unvollstaendig: ${g.ids[0]}`); if (/wechselrede/.test(g.art) && g.ids.length < 2) console.log("Hinweis: Wechselrede von einer Meldung gekappt:", g.ids[0]); }
// 4. Wiederholung
const ids = zeilen.map((z) => z.id); if (new Set(ids).size !== ids.length) probleme.push("Satz doppelt gespielt");
protokoll.zeilen = zeilen; protokoll.gruppen = gruppen.map((g) => ({ t: g.t, bis: g.bis, art: g.art, ids: g.ids, ende: g.ende, fueller: g.fueller })); protokoll.probleme = probleme;
delete protokoll.wiedergabe;
if (AUS) writeFileSync(AUS, JSON.stringify(protokoll, null, 1) + "\n");
console.log("Konsole:", JSON.stringify(protokoll.konsole.slice(0, 5)));
for (const g of protokoll.gruppen) console.log(String(g.t).padStart(6), String(g.bis).padStart(6), g.fueller ? "FUELLER" : "       ", g.art.padEnd(24), g.ids.join(" + "), g.ende === "pause" ? "(abgebrochen)" : "");
console.log("Fueller:", fuell.length, "Hallen-Einwuerfe:", halle.length, "Dauer s:", Math.round(protokoll.dauerS));
console.log(probleme.length ? "PROBLEME:\n" + probleme.join("\n") : "keine Probleme");
process.exit(probleme.length ? 1 : 0);
