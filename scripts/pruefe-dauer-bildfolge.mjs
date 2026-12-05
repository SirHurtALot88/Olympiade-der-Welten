// ===================================================================================
// DAUER: BILDFOLGE UEBER DAS GANZE SPIEL + AUTOMATISCHE PRUEFUNG (30.11., docs/design/dauer-nach-kadergroesse-30-11.md Abschnitt 7).
// Spielt ein Spiel der Motor-Seite (public/mockups/battle-mode.html, dieselbe Engine wie in der App) mit virtueller Uhr (Playwright
// `page.clock`, 60 Bilder/s, Tempo 1x) vom Anpfiff bis `done` durch und prueft:
//   1. Gesamtdauer im Band (Standard 180 bis 300 s, bei k=6),
//   2. Spielzeit `t` laeuft gleichmaessig (Sprung = |Delta t je virtueller Sekunde - 1| > 0,25),
//   3. keine Enthuellung waehrend der Zwischenstand-Tafel (der Zeiger der Warteschlange steht in der Pause still),
//   4. die Spieluhr in der Tafel-Pause (laeuft sie weiter? wird nur gemeldet),
//   5. gezeigter Endstand (Kopfzeile) gleich dem Endstand der Sonde `buehneInhaltSonde` (= die gebuchte Rechnung, gleiche Saat/Kader).
// Je 10 virtuelle Sekunden ein Bild (ins Scratch-Verzeichnis), dazu die Tafel-Pause und der Endstand (in --aus).
//
//   env -u NODE_OPTIONS flock /tmp/oly-aufnahme.lock node scripts/pruefe-dauer-bildfolge.mjs <disziplin> --aus=<ordner> [--k=6] [--viewport=1920x1080]
//        [--saat=1] [--bilder=<scratchordner>] [--band=180,300]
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
const disziplin = args.find((a) => !a.startsWith("--"));
if (!disziplin) { console.error("Nutzung: pruefe-dauer-bildfolge.mjs <disziplin> --aus=<ordner> [--k --viewport --saat --bilder --band]"); process.exit(1); }
const AUS = flag("aus", "docs/design/dauer-nach-kadergroesse-30-11");
const K = Number(flag("k", 6));
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const SAAT = Number(flag("saat", 1));
const BILDER = flag("bilder", `/tmp/bildfolge-${disziplin}-k${K}`);
const [BAND_VON, BAND_BIS] = flag("band", "180,300").split(",").map(Number);
// --breaking=gauntlet (01.12.): Breaking im alten Format (Messhebel `breakingFormat`); Tag-Team ist die Vorgabe.
const BR_FORMAT = flag("breaking", "");
// --dauer=alt|neu|neu2 (01.12.): Messhebel `dauerBloecke` (Vorgabe des Motors: neu2); "neu" = Stand vom 30.11. als Vergleich.
const DAUER = flag("dauer", "");
const PRAEFIX = `${disziplin}-k${K}-${VW}${BR_FORMAT ? "-" + BR_FORMAT : ""}${DAUER ? "-" + DAUER : ""}`;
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
const bericht = { disziplin, k: K, viewport: `${VW}x${VH}`, saat: SAAT, band: [BAND_VON, BAND_BIS], pruefungen: {}, bilder: [], fehler: [] };
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  seite.on("pageerror", (e) => bericht.fehler.push(String(e).slice(0, 300)));
  await seite.clock.install({ time: new Date("2026-11-30T12:00:00Z") });
  await seite.addInitScript(({ heim, gast, saat, d }) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    window.__olyArenaKader = { seedByDisciplineId: { [d]: saat }, heim, gast };
  }, { heim: fam[0].heim.slice(0, K), gast: fam[0].gast.slice(0, K), saat: SAAT, d: disziplin });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 600 && !(await seite.evaluate(() => !!(window.__arena && window.__arena.setDisc))); i++) await seite.clock.runFor(100);
  await seite.evaluate(({ d, fmt, dauer }) => {
    const A = window.__arena;
    if (fmt) A.breakingFormat(fmt);
    if (dauer) A.dauerBloecke(dauer);
    A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
    A.setDisc(d); document.getElementById("t2").click(); document.getElementById("play").click();
  }, { d: disziplin, fmt: BR_FORMAT, dauer: DAUER });
  const stand = () => seite.evaluate(() => {
    const A = window.__arena, s = A.buehneLaufStand(), st = A.anpfiffStatus();
    // Kopfzeile: erstes Element, dessen Text genau "<zahl> : <zahl>" ist (grosse Spielstandanzeige der Seite).
    let kopf = null;
    for (const el of document.querySelectorAll("div,span,b,strong")) {
      if (el.children.length === 0 && /^\s*[\d.,]+\s*:\s*[\d.,]+\s*$/.test(el.textContent || "")) { kopf = el.textContent.trim(); break; }
    }
    const uhr = (document.body.innerText.match(/(\d+:\d\d)\s*·\s*(bereit|beendet|läuft|laeuft|Pause)/i) || [])[1] || null;
    return { t: s.t, done: s.done, zeiger: s.zeiger, laenge: s.laenge, pause: s.pause, tafel: s.zwischenstand ? s.zwischenstand.titel : null, anpfiff: st.laeuft && st.ticks > 0, kopf, uhr };
  });
  let t0 = null, vSek = 0, vorher = null, ende = null;
  const reihe = [];
  while (vSek < 1200) {
    await seite.clock.runFor(1000); vSek += 1;
    const s = await stand();
    if (t0 == null && (s.anpfiff || s.done)) t0 = vSek;
    if (t0 == null) continue;
    reihe.push({ v: vSek - t0, ...s });
    const rel = vSek - t0;
    if (rel % 10 === 0) {
      const f = `${PRAEFIX}-${String(rel).padStart(3, "0")}.jpg`;
      await seite.screenshot({ path: path.join(BILDER, f), type: "jpeg", quality: 70 });
    }
    if (s.tafel && !bericht.bilder.some((b) => b.tafel === s.tafel)) {
      await seite.waitForTimeout(100);
      const f = `${PRAEFIX}-tafel-${bericht.bilder.length + 1}.jpg`;
      await seite.screenshot({ path: path.join(AUS, f), type: "jpeg", quality: 80 });
      bericht.bilder.push({ datei: f, tafel: s.tafel, v: rel });
    }
    if (s.done) { ende = rel; break; }
  }
  // Endstand
  await seite.clock.runFor(2000);
  const fin = await stand();
  await seite.screenshot({ path: path.join(AUS, `${PRAEFIX}-ende.jpg`), type: "jpeg", quality: 80 });
  bericht.bilder.push({ datei: `${PRAEFIX}-ende.jpg`, kopf: fin.kopf });

  // 1. Dauer
  bericht.pruefungen.dauerSek = ende;
  bericht.pruefungen.imBand = ende != null && ende >= BAND_VON && ende <= BAND_BIS;
  // 2. Spruenge
  // `t` ist Sim-Zeit; je virtueller Sekunde ruecken Sim-Sekunden um 1/ZEIT_DEHNUNG vor (Disziplin-Konstante). Sprung = Abweichung > 50 % vom Median.
  const dts = reihe.slice(1).filter((r) => !r.done).map((r, i) => r.t - reihe[i].t).sort((a, b) => a - b);
  const med = dts.length ? dts[dts.length >> 1] : 1;
  bericht.pruefungen.simProSekunde = +med.toFixed(3);
  const spruenge = [];
  for (let i = 1; i < reihe.length; i++) {
    if (reihe[i].done) continue;
    const dt = reihe[i].t - reihe[i - 1].t;
    if (Math.abs(dt / med - 1) > 0.5) spruenge.push({ v: reihe[i].v, dt: +dt.toFixed(2) });
  }
  bericht.pruefungen.zeitSpruenge = spruenge;
  // 3. + 4. Pause: Zeiger steht still; Uhr?
  const pausenZeilen = reihe.filter((r) => r.pause);
  let zeigerBewegt = 0, uhrLaeuft = 0;
  for (let i = 1; i < reihe.length; i++) {
    if (reihe[i].pause && reihe[i - 1].pause) {
      if (reihe[i].zeiger !== reihe[i - 1].zeiger) zeigerBewegt++;
      if (reihe[i].uhr !== reihe[i - 1].uhr) uhrLaeuft++;
    }
  }
  bericht.pruefungen.pausenSekunden = pausenZeilen.length;
  bericht.pruefungen.zeigerBewegtInPause = zeigerBewegt;
  bericht.pruefungen.uhrZaehltInPauseWeiter = uhrLaeuft > 0;
  bericht.pruefungen.tafeln = bericht.bilder.filter((b) => b.tafel).map((b) => b.tafel);
  // 5. Endstand gegen die Sonde (gleiche Saat und Kader)
  const sonde = await seite.evaluate(({ d, saat }) => { const r = window.__arena.buehneInhaltSonde(d, saat); return r ? { seiten: r.seiten, bloecke: r.bloecke } : null; }, { d: disziplin, saat: SAAT });
  bericht.pruefungen.endstandKopf = fin.kopf;
  bericht.pruefungen.endstandSonde = sonde ? sonde.seiten : null;
  bericht.pruefungen.bloecke = sonde ? sonde.bloecke : null;
  const norm = (x) => String(x).replace(/\s/g, "").replace(/,/g, ".");
  const kopfZahlen = fin.kopf ? fin.kopf.split(":").map((x) => Number(norm(x))) : null;
  bericht.pruefungen.endstandGleich = !!(kopfZahlen && sonde && kopfZahlen.length === 2 && Math.abs(kopfZahlen[0] - sonde.seiten[0]) < 0.51 && Math.abs(kopfZahlen[1] - sonde.seiten[1]) < 0.51);
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(AUS, `bildfolge-${PRAEFIX}.json`), JSON.stringify(bericht, null, 1) + "\n");
console.log(JSON.stringify(bericht.pruefungen), bericht.fehler.length ? "FEHLER " + bericht.fehler.join(" | ") : "");
