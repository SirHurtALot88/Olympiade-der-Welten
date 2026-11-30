// ===================================================================================
// SPIELDAUER JE DISZIPLIN (29.11., docs/design/spieldauer-angleichen-29-11.md).
//
// Chris, 29.11.: Spurt, Staffel und Takeshi "sollen ja weiterhin wenigstens irgendwo zwischen 3 und 5 Minuten liegen. Oder
// 6 Minuten ... Basketball ist ja unser Benchmark, wie lang das ist. Und ungefaehr sollten die anderen ja auch so in einem
// Rahmen sein."
//
// Misst die ANZEIGE-Dauer bei Tempo 1x, also die Wandzeit, die ein Zuschauer bei 60 Bildern/s sieht -- ohne von der
// Bildrate des Messrechners abzuhaengen. Weg: window.__arena.sondenLauf(n) ruft genau das, was loop() je Sechzigstel
// Zuschauzeit ruft (anzeigeSechzigstel(zeitFaktor()), also inklusive ZEIT_DEHNUNG); die ANZEIGE_BREMSE wirkt nur in loop()
// (weniger/mehr Sechzigstel je Wandsekunde) und wird hier aus der Engine-Quelle gelesen und multipliziert:
//
//     Anzeige-Dauer [s] = Sechzigstel bis vorbei() / 60 x ANZEIGE_BREMSE[disc]
//
// Nicht enthalten (feste Zuschlaege, fuer alle gleich): Anpfiff-Countdown 1,5-3 s, Endstand-Nachlauf 3,5 s, Figuren-Warten
// bis 4 s, Einlauf vor dem Anpfiff. Die fruehere Messung (#1785, miss-tempo-je-disziplin.mjs) rechnete lange Spiele von
// Tempo 4x hoch; unter Last fehlen dort Bilder, und die Hochrechnung ueberschaetzt (Basketball 567 s statt ~370 s).
//
// Aufruf:  node scripts/miss-spieldauer.mjs [disziplin ...] [--saaten=1,7,42,1337,4242] [--json=datei] [--pods]
//          [--zf-bild]  (Zeitfahren: Anteil der Zeit mit 1/2/3/4+ fahrenden Fahrern im Kamera-Ausschnitt)
//          [--engine-alt=datei]  (Vorher-Stand der Engine)
// Pods (--pods): Staffel/Takeshi als Vierer-Pod und der Battlefield-Pod mit der Kader-Familie (Live-Abbild).
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);

export const ALLE = [
  "tdm", "mini-dm", "battlefield", "basketball", "football", "hockey",
  "gewichtheben", "showcase", "eiskunstlauf", "breaking", "wettessen", "speed-schach", "i-spy", "tennis", "fechten",
  "spurt", "time-trial", "climbing", "staffel", "takeshis-castle",
];

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const SAATEN = flag("saaten", "1,7,42,1337,4242").split(",").map(Number);
const JSON_AUS = flag("json", null);
const ALT = flag("engine-alt", null);
const PODS = args.includes("--pods");
const ZF_BILD = args.includes("--zf-bild");
// --uhr: Wandzeit statt Sechzigstel. Die Seite laeuft unter der Playwright-Uhr (page.clock): requestAnimationFrame, setTimeout und
// performance.now sind virtuell, je Bild 16 ms -- also genau das, was ein Zuschauer bei 60 Bildern/s sieht, inklusive aller Teile,
// die NICHT ueber Sim-Ticks laufen (Buehnen-Pausen, Einblendungen, Mini-DM-Rundenshow). Unabhaengig von der Last des Messrechners.
// Gemessen wird vom Anpfiff (erster Tick) bis anpfiffStatus().done; Countdown und Endstand-Nachlauf sind aus.
const UHR = args.includes("--uhr");
const BB_FORMAT = (args.find((x) => x.startsWith("--basketball-format=")) ?? "").slice("--basketball-format=".length) || null;
const GH_FORMAT = (args.find((x) => x.startsWith("--gewichtheben-format=")) ?? "").slice("--gewichtheben-format=".length) || null;
const HK_MODUS = (args.find((x) => x.startsWith("--hockey-modus=")) ?? "").slice("--hockey-modus=".length) || null;
// --football-format=goalline|<json> (Football Goal-Line-Stand, 30.11.): Messhebel `footballFormat` (JSON z. B. {"jeSeite":4}).
const FB_FORMAT = (args.find((x) => x.startsWith("--football-format=")) ?? "").slice("--football-format=".length) || null;
const liste = args.filter((a) => !a.startsWith("--"));
const ziele = liste.length ? liste : ALLE;
const MAXTICKS = 60 * 1800;

const ENGINE_QUELLE = readFileSync(ALT || path.join(PUBLIC, "mockups/battle-mode.engine.js"), "utf8");
/** Liest `const <name>={...}` (Zahlen je Schluessel) aus der Engine-Quelle. */
function lies(name) {
  const start = ENGINE_QUELLE.indexOf(`const ${name}={`);
  if (start < 0) return {};
  const koerper = ENGINE_QUELLE.slice(start, ENGINE_QUELLE.indexOf("};", start)).split("\n").map((z) => z.replace(/\/\/.*$/, "")).join("\n");
  const aus = {};
  for (const m of koerper.matchAll(/(?:"([a-z-]+)"|([a-z]+))\s*:\s*([0-9]+(?:\.[0-9]+)?)/g)) aus[m[1] ?? m[2]] = Number(m[3]);
  return aus;
}
const BREMSE = lies("ANZEIGE_BREMSE");
const DEHNUNG = lies("ZEIT_DEHNUNG");

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      if (p.endsWith("battle-mode.engine.js")) res.end(ENGINE_QUELLE); else createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});

function ladePodKader() {
  const p = path.join(WURZEL, "data/generated/kaderfamilie-live-save.json");
  if (!existsSync(p)) return null;
  const v = JSON.parse(readFileSync(p, "utf8")).varianten;
  return [{ name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
    { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast }];
}

const median = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const ergebnis = { stand: new Date().toISOString().slice(0, 10), saaten: SAATEN, bremse: BREMSE, disziplinen: {} };
async function neueSeite() {
  const seite = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: {} }; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.sondenLauf, null, { timeout: 90000 });
  await seite.evaluate(() => { const A = window.__arena; A.endstandNachlauf && A.endstandNachlauf(false); A.anpfiffCountdown && A.anpfiffCountdown(false); });
  // --hockey-modus=shootout|<json> (Hockey-Shootout, 29.11.): Messhebel `hockeyModus` (JSON z. B. {"jeSeite":4} fuer die Kadergroesse).
  // --gewichtheben-format=schicht|<json> (Gewichtheben "Die Schicht", 29.11.): Messhebel `gewichthebenFormat`.
  if (GH_FORMAT) await seite.evaluate((m) => window.__arena.gewichthebenFormat(m), GH_FORMAT.startsWith("{") ? JSON.parse(GH_FORMAT) : GH_FORMAT);
  if (HK_MODUS) await seite.evaluate((m) => window.__arena.hockeyModus(m), HK_MODUS.startsWith("{") ? JSON.parse(HK_MODUS) : HK_MODUS);
  // --basketball-format=dreier|<json> (Basketball Dreier-Shootout, 29.11.): Messhebel `basketballFormat`.
  if (BB_FORMAT) await seite.evaluate((m) => window.__arena.basketballFormat(m), BB_FORMAT.startsWith("{") ? JSON.parse(BB_FORMAT) : BB_FORMAT);
  if (FB_FORMAT) await seite.evaluate((m) => window.__arena.footballFormat(m), FB_FORMAT.startsWith("{") ? JSON.parse(FB_FORMAT) : FB_FORMAT);
  return seite;
}

// Bremse je Format wie anzeigeBremse() in der Engine: Spurt nur klassisch (Motor-Vorgabe), Climbing nur Canyon (Vorgabe).
const bremseFuer = (d) => BREMSE[d] || 1;

async function uhrLauf(d, saat) {
  const seite = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  try {
    await seite.clock.install({ time: new Date("2026-11-29T12:00:00Z") });
    await seite.addInitScript((saat) => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: {} }; window.__olySaat = saat; }, saat);
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
    for (let i = 0; i < 600 && !(await seite.evaluate(() => !!(window.__arena && window.__arena.setDisc))); i++) await seite.clock.runFor(100);
    // --gewichtheben-format=schicht|<json> gilt auch im Wanduhr-Lauf (29.11.).
    if (GH_FORMAT) await seite.evaluate((m) => window.__arena.gewichthebenFormat(m), GH_FORMAT.startsWith("{") ? JSON.parse(GH_FORMAT) : GH_FORMAT);
    await seite.evaluate((d) => { const A = window.__arena; A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
      A.bahnPodAnzeigen && A.bahnPodAnzeigen(d, null); if (d === "battlefield" && A.battlefieldPodAnzeigen) A.battlefieldPodAnzeigen(null);
      window.__olyArenaKader.seedByDisciplineId[d] = window.__olySaat; A.setDisc(d); document.getElementById("t2").click(); document.getElementById("play").click(); }, d);
    let t = 0, anpfiff = null;
    while (t < 1800 * 1000) {
      await seite.clock.runFor(anpfiff == null ? 100 : 2000); t += anpfiff == null ? 100 : 2000;
      const st = await seite.evaluate(() => window.__arena.anpfiffStatus());
      if (anpfiff == null && (st.done || (st.laeuft && st.ticks > 0))) anpfiff = t;
      if (st.done) return { anzeigeS: +((t - anpfiff) / 1000).toFixed(1), vorbei: true };
    }
    return { anzeigeS: null, vorbei: false };
  } finally { await seite.close().catch(() => {}); }
}

try {
  if (UHR) {
    for (const d of ziele) {
      const werte = [];
      for (const saat of SAATEN) { const r = await uhrLauf(d, saat); if (r.vorbei) werte.push(r.anzeigeS); }
      const zeile = { bremse: bremseFuer(d), dehnung: DEHNUNG[d] || 1, medianS: werte.length ? +median(werte).toFixed(0) : null, minS: Math.round(Math.min(...werte)), maxS: Math.round(Math.max(...werte)), werte };
      ergebnis.disziplinen[d] = zeile;
      console.log(d.padEnd(16), `Wand ${zeile.medianS} s (${zeile.minS}-${zeile.maxS})`, JSON.stringify(werte));
    }
    throw "fertig";
  }
  let seite = await neueSeite();
  for (const d of ziele) {
    const proSaat = [];
    for (const saat of SAATEN) {
      let r;
      for (let versuch = 0; versuch < 3; versuch++) {
        try {
          r = await seite.evaluate(({ d, saat, MAXTICKS, zfBild }) => {
            const A = window.__arena;
            A.bahnPodAnzeigen && A.bahnPodAnzeigen(d, null);
            if (d === "battlefield" && A.battlefieldPodAnzeigen) A.battlefieldPodAnzeigen(null);
            window.__olyArenaKader.seedByDisciplineId[d] = saat;
            A.setDisc(d);
            let ticks = 0;
            const imBild = [0, 0, 0, 0, 0];   // 0, 1, 2, 3, 4+ fahrende Fahrer im Kamera-Ausschnitt (je Tick)
            const schritt = zfBild && d === "time-trial" ? 1 : 120;
            while (ticks < MAXTICKS) {
              A.sondenLauf(schritt); ticks += schritt;
              if (schritt === 1) {
                const z = A.zfProbe();
                const breite = 1 / z.zoom, links = Math.max(0, Math.min(1 - breite, z.cx - breite / 2));
                const n = z.laeufer.filter((u) => u.fertig == null && u.startT <= z.rennT && u.pos >= links && u.pos <= links + breite).length;
                imBild[Math.min(4, n)]++;
              }
              if (A.vorbei()) break;
            }
            return { ticks, vorbei: A.vorbei(), imBild: schritt === 1 ? imBild : null, rennT: d === "time-trial" ? A.zfProbe().rennT : null };
          }, { d, saat, MAXTICKS, zfBild: ZF_BILD });
          break;
        } catch (e) {
          console.error(`  [${d} Saat ${saat}: Versuch ${versuch + 1} -- ${String(e).slice(0, 120)}]`);
          await seite.close().catch(() => {});
          seite = await neueSeite();
        }
      }
      if (!r) { proSaat.push(null); continue; }
      const anzeigeS = r.ticks / 60 * bremseFuer(d);
      proSaat.push({ saat, sechzigstel: r.ticks, anzeigeS: +anzeigeS.toFixed(1), vorbei: r.vorbei, ...(r.imBild ? { imBild: r.imBild } : {}), ...(r.rennT != null ? { rennT: +r.rennT.toFixed(2) } : {}) });
    }
    const ok = proSaat.filter((x) => x && x.vorbei);
    const werte = ok.map((x) => x.anzeigeS);
    const zeile = { bremse: bremseFuer(d), dehnung: DEHNUNG[d] || 1, medianS: werte.length ? +median(werte).toFixed(0) : null,
      minS: werte.length ? Math.round(Math.min(...werte)) : null, maxS: werte.length ? Math.round(Math.max(...werte)) : null, proSaat };
    if (ZF_BILD && d === "time-trial") {
      const summe = [0, 0, 0, 0, 0];
      for (const x of ok) x.imBild.forEach((v, i) => { summe[i] += v; });
      const fahrend = summe[1] + summe[2] + summe[3] + summe[4];
      zeile.imBildAnteil = { eins: +(summe[1] / fahrend).toFixed(2), zwei: +(summe[2] / fahrend).toFixed(2), drei: +(summe[3] / fahrend).toFixed(2), vierPlus: +(summe[4] / fahrend).toFixed(2), ohneFahrerImBild: +(summe[0] / (fahrend + summe[0])).toFixed(2) };
    }
    ergebnis.disziplinen[d] = zeile;
    console.log(d.padEnd(16), `Median ${zeile.medianS} s (${zeile.minS}-${zeile.maxS})`, `Bremse ${zeile.bremse}`, `Dehnung ${zeile.dehnung}`, zeile.imBildAnteil ? JSON.stringify(zeile.imBildAnteil) : "", ok.length < SAATEN.length ? `!! ${SAATEN.length - ok.length} Saaten nicht fertig` : "");
  }

  if (PODS) {
    const teams = ladePodKader();
    for (const [d, art] of [["staffel", "bahn"], ["takeshis-castle", "bahn"], ["battlefield", "bf"]]) {
      const werte = [];
      for (const saat of SAATEN) {
        const r = await seite.evaluate(({ d, art, teams, saat, MAXTICKS }) => {
          const A = window.__arena;
          if (art === "bahn") A.bahnPodAnzeigen(d, { teams, saat }); else A.battlefieldPodAnzeigen({ teams, saat });
          A.setDisc(d);
          let ticks = 0;
          while (ticks < MAXTICKS) { A.sondenLauf(120); ticks += 120; if (A.vorbei()) break; }
          const aus = { ticks, vorbei: A.vorbei() };
          if (art === "bahn") A.bahnPodAnzeigen(d, null); else A.battlefieldPodAnzeigen(null);
          return aus;
        }, { d, art, teams, saat, MAXTICKS });
        if (r.vorbei) werte.push(+(r.ticks / 60 * bremseFuer(d)).toFixed(1));
      }
      const zeile = { bremse: bremseFuer(d), medianS: werte.length ? +median(werte).toFixed(0) : null, minS: Math.round(Math.min(...werte)), maxS: Math.round(Math.max(...werte)), werte };
      ergebnis.disziplinen[d + ":pod"] = zeile;
      console.log((d + ":pod").padEnd(16), `Median ${zeile.medianS} s (${zeile.minS}-${zeile.maxS})`, `Bremse ${zeile.bremse}`);
    }
  }
} catch (e) { if (e !== "fertig") throw e; } finally {
  await browser.close();
  server.close();
}
if (JSON_AUS) { mkdirSync(path.dirname(JSON_AUS), { recursive: true }); writeFileSync(JSON_AUS, JSON.stringify(ergebnis, null, 1) + "\n"); }
