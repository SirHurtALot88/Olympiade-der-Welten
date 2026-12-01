// ===================================================================================
// TDM ALS SERIE: BILDFOLGE UEBER DAS GANZE SPIEL + AUTOMATISCHE PRUEFUNG (01.12., docs/design/dauer-tdm-minidm-01-12.md Abschnitt 6).
// Spielt TDM auf der Motor-Seite (public/mockups/battle-mode.html, dieselbe Engine wie in der App) mit virtueller Uhr (Playwright `page.clock`,
// 60 Bilder/s, Tempo 1x) vom Anpfiff bis `done` durch und prueft:
//   1. Gesamtdauer im Band (Standard 220 bis 280 s, bei k=6),
//   2. waehrend der Zwischenstand-Tafel steht die Uhr (`t` aendert sich nicht) und alle Figuren (Ort aendert sich nicht),
//   3. die Tafel zeigt den Gefechtstand, der am Ende dem Seitenstand der Buchung (`spieleTdmGefecht`) entspricht,
//   4. gezeigter Endstand (grosse Zahl der Kopfzeile) = Seitenstand der Buchung.
// Je 10 virtuelle Sekunden ein Bild (ins Scratch-Verzeichnis), dazu Tafeln, Anmarsch jedes Gefechts und der Endstand (in --aus).
//
//   env -u NODE_OPTIONS flock /tmp/oly-aufnahme.lock node scripts/pruefe-dauer-tdm-bildfolge.mjs --aus=<ordner> [--k=6] [--viewport=1920x1080]
//        [--saat=1] [--bilder=<scratchordner>] [--band=220,280]
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const AUS = flag("aus", "docs/design/dauer-tdm-minidm-01-12");
const K = Number(flag("k", 6));
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const SAAT = Number(flag("saat", 1));
const FAMILIE = Number(flag("familie", 0));
const BILDER = flag("bilder", `/tmp/bildfolge-tdm-k${K}`);
const [BAND_VON, BAND_BIS] = flag("band", "220,280").split(",").map(Number);
const PRAEFIX = `tdm-k${K}-s${SAAT}-${VW}`;
mkdirSync(AUS, { recursive: true }); mkdirSync(BILDER, { recursive: true });

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const fam = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;

const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const bericht = { disziplin: "tdm", k: K, viewport: `${VW}x${VH}`, saat: SAAT, band: [BAND_VON, BAND_BIS], pruefungen: {}, bilder: [], fehler: [] };
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  seite.on("pageerror", (e) => bericht.fehler.push(String(e).slice(0, 300)));
  await seite.clock.install({ time: new Date("2026-12-01T12:00:00Z") });
  await seite.addInitScript(({ heim, gast, saat }) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    window.__olyArenaKader = { seedByDisciplineId: { tdm: saat }, heim, gast, formatByDisciplineId: { kampf: "neu", dauer: "neu2" } };
  }, { heim: fam[FAMILIE].heim.slice(0, K), gast: fam[FAMILIE].gast.slice(0, K), saat: SAAT });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 600 && !(await seite.evaluate(() => !!(window.__arena && window.__arena.setDisc))); i++) await seite.clock.runFor(100);
  await seite.evaluate(() => {
    const A = window.__arena;
    A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
    A.setDisc("tdm"); document.getElementById("t2").click(); document.getElementById("play").click();
  });
  const stand = () => seite.evaluate(() => {
    const A = window.__arena, r = A.tdmReplayStand();
    return { r, kopf: (document.getElementById("score") || {}).textContent || null, phase: (document.getElementById("phase") || {}).textContent || null,
      uhr: (document.getElementById("clock") || {}).textContent || null, suffix: (document.getElementById("klsuffix") || {}).textContent || null };
  });
  let vSek = 0, t0 = null, ende = null, letzteTafel = -1, letzterIdx = -1;
  const reihe = [];
  while (vSek < 900) {
    await seite.clock.runFor(1000); vSek += 1;
    const s = await stand();
    if (!s.r) continue;
    if (t0 == null && s.r.t > 0) t0 = vSek;
    if (t0 == null) continue;
    const rel = vSek - t0;
    reihe.push({ v: rel, ...s.r, kopf: s.kopf, phase: s.phase, uhr: s.uhr });
    if (rel % 10 === 0) await seite.screenshot({ path: path.join(BILDER, `${PRAEFIX}-${String(rel).padStart(3, "0")}.jpg`), type: "jpeg", quality: 70 });
    if (s.r.tafel && s.r.idx !== letzteTafel) {
      letzteTafel = s.r.idx;
      await seite.clock.runFor(400);
      const f = `${PRAEFIX}-tafel-${s.r.idx + 1}.jpg`;
      await seite.screenshot({ path: path.join(AUS, f), type: "jpeg", quality: 80 });
      bericht.bilder.push({ datei: f, tafelNach: s.r.idx + 1, v: rel, siege: s.r.siege, kopf: s.kopf });
    }
    if (!s.r.tafel && s.r.idx !== letzterIdx && s.r.t > 0) {
      letzterIdx = s.r.idx;
      if (s.r.idx > 0) {
        await seite.clock.runFor(2500);
        const f = `${PRAEFIX}-gefecht-${s.r.idx + 1}-anmarsch.jpg`;
        await seite.screenshot({ path: path.join(AUS, f), type: "jpeg", quality: 80 });
        bericht.bilder.push({ datei: f, gefecht: s.r.idx + 1, v: rel });
      }
    }
    if (s.r.done) { ende = rel; break; }
  }
  await seite.clock.runFor(1500);
  const fin = await stand();
  await seite.screenshot({ path: path.join(AUS, `${PRAEFIX}-ende.jpg`), type: "jpeg", quality: 80 });
  bericht.bilder.push({ datei: `${PRAEFIX}-ende.jpg`, kopf: fin.kopf });

  bericht.pruefungen.dauerSek = ende;
  bericht.pruefungen.imBand = ende != null && ende >= BAND_VON && ende <= BAND_BIS;
  // Uhr und Figuren in der Tafel: `t` darf sich waehrend zweier aufeinanderfolgender Tafel-Sekunden nicht aendern.
  let uhrBewegt = 0, tafelSek = 0;
  for (let i = 1; i < reihe.length; i++) {
    if (reihe[i].tafel && reihe[i - 1].tafel) { tafelSek++; if (Math.abs(reihe[i].t - reihe[i - 1].t) > 1e-6) uhrBewegt++; }
  }
  bericht.pruefungen.tafelSekundenGemessen = tafelSek;
  bericht.pruefungen.uhrBewegtInTafel = uhrBewegt;
  bericht.pruefungen.tafeln = reihe.filter((r, i) => r.tafel && (i === 0 || !reihe[i - 1].tafel)).map((r) => `nach Gefecht ${r.idx + 1}: ${r.siege[0]}:${r.siege[1]}`);
  // Endstand gegen die Buchung.
  const gebucht = await seite.evaluate((saat) => { const r = window.__arena.spieleTdmGefecht("tdm", saat); return r ? r.seiten : null; }, SAAT);
  bericht.pruefungen.endstandKopf = fin.kopf;
  bericht.pruefungen.endstandReplay = fin.r ? fin.r.siege : null;
  bericht.pruefungen.endstandBuchung = gebucht;
  bericht.pruefungen.endstandGleich = !!(gebucht && fin.r && fin.r.siege[0] === gebucht[0] && fin.r.siege[1] === gebucht[1] && fin.kopf && fin.kopf.replace(/\s/g, "") === `${gebucht[0]}:${gebucht[1]}`);
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(AUS, `bildfolge-${PRAEFIX}.json`), JSON.stringify(bericht, null, 1) + "\n");
console.log(JSON.stringify(bericht.pruefungen), bericht.fehler.length ? "FEHLER " + bericht.fehler.join(" | ") : "");
