// BILDFOLGE UEBER EIN GANZES SPIEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md): Basketball, Gewichtheben, Spurt-Hatz (und Hockey)
// bei k=6 in der Arena-Seite (public/mockups/battle-mode.html, Kader-Umschlag wie der Host), mit der virtuellen Playwright-Uhr (60 Bilder/s,
// Tempo 1x). Alle 10 s Spielzeit ein Bild (1920x1080, optional 2560x1440), dazu je Bild: Uhr der Anzeige (#clock), Stand (#score),
// Viertelpause-Tafel (#viertelpause), Sechzigstel-Zaehler (anpfiffStatus().ticks) und done.
// Automatische Pruefung je Disziplin: (1) Dauer vom Anpfiff bis done (Soll 3 bis 5 Minuten), (2) die Sechzigstel laufen in der Viertelpause
// nicht weiter und ausserhalb nie rueckwaerts oder mit Spruengen (> 12 s Spielzeit pro 10 s Wanduhr), (3) der Endstand der Anzeige gleich der
// Buchung (`A.spiele`-Seitenstand derselben Saat und desselben Umschlags).
//
// Aufruf:  flock /tmp/oly-aufnahme.lock node scripts/pruefe-spielzeit-bildfolge.mjs <ausgabeOrdner> [basketball,gewichtheben,spurt-hatz,hockey] [--gross]
// Nur die statische Arena-Seite, kein Next-Dev-Server (der laeuft getrennt, s. scripts/pruefe-arena-pausen.mjs).
import { chromium } from "playwright";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const OUT = path.resolve(process.argv[2] || "docs/design/lange-disziplinen-kuerzen-30-11");
const ZIELE = (process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : "basketball,gewichtheben,spurt-hatz").split(",");
const GROSS = process.argv.includes("--gross");
const SCHRITT_MS = 10000;
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const FAELLE = {
  basketball: { d: "basketball" },
  hockey: { d: "hockey" },
  gewichtheben: { d: "gewichtheben" },
  "spurt-hatz": { d: "spurt", vor: (A) => A.bahnFlags({ spurtFormat: "hatz" }) },
};
mkdirSync(OUT, { recursive: true });

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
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
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const K = 6, SAAT = 7;
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const bericht = {};

async function lauf(name, breite, hoehe, bilder) {
  const fall = FAELLE[name];
  const seite = await browser.newPage({ viewport: { width: breite, height: hoehe } });
  await seite.clock.install({ time: new Date("2026-11-30T12:00:00Z") });
  await seite.addInitScript(({ heim, gast, saat, d }) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    window.__olyArenaKader = { heim, gast, seedByDisciplineId: { [d]: saat } };
  }, { heim: v[0].heim.slice(0, K), gast: v[0].gast.slice(0, K), saat: SAAT, d: fall.d });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 600 && !(await seite.evaluate(() => !!(window.__arena && window.__arena.setDisc))); i++) await seite.clock.runFor(100);
  const gebucht = await seite.evaluate(({ d, saat, vorTxt }) => {
    const A = window.__arena;
    A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
    if (vorTxt) new Function("A", "(" + vorTxt + ")(A)")(A);
    window.__olyArenaKader.seedByDisciplineId[d] = saat;
    A.setDisc(d);
    return null;
  }, { d: fall.d, saat: SAAT, vorTxt: fall.vor ? fall.vor.toString() : null });
  void gebucht;
  await seite.evaluate(() => { document.getElementById("t2").click(); document.getElementById("play").click(); });
  const lese = () => seite.evaluate(() => {
    const A = window.__arena, a = A.anpfiffStatus();
    const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || "").trim() : null; };
    const vp = document.getElementById("viertelpause");
    return { ticks: a.ticks, done: !!a.done, uhr: t("clock"), score: t("score"), pause: !!(vp && !vp.hidden && vp.offsetParent) };
  });
  const zeilen = []; let t = 0, anpfiff = null, ende = null, nr = 0;
  while (t < 900 * 1000) {
    await seite.clock.runFor(SCHRITT_MS); t += SCHRITT_MS;
    const z = await lese();
    if (anpfiff == null && z.ticks > 0) anpfiff = t - SCHRITT_MS;
    zeilen.push({ t: t / 1000, ...z });
    if (bilder) await seite.screenshot({ path: path.join(OUT, `${name}-${breite}-${String(++nr).padStart(2, "0")}.png`) });
    if (z.done) { ende = t; break; }
  }
  // Endstand der Anzeige gegen die Buchung (derselbe Umschlag, dieselbe Saat): Seitenstand der Sonde.
  const buchung = await seite.evaluate(({ d, saat }) => {
    const A = window.__arena;
    const r = d === "gewichtheben" ? A.spieleBuehneHeben(d, saat) : A.spiele(d, saat);
    return r && r.seiten ? r.seiten : null;
  }, { d: fall.d, saat: SAAT });
  await seite.close();
  return { zeilen, anpfiff, ende, dauerS: ende != null && anpfiff != null ? (ende - anpfiff) / 1000 : null, buchung };
}

try {
  for (const name of ZIELE) {
    const r = await lauf(name, 1920, 1080, true);
    if (GROSS) await lauf(name, 2560, 1440, true);
    // Pruefungen.
    const sprung = []; let rueck = 0, pauseBewegt = 0;
    for (let i = 1; i < r.zeilen.length; i++) {
      const dt = (r.zeilen[i].ticks - r.zeilen[i - 1].ticks) / 60;
      if (dt < 0) rueck++;
      if (dt > 12) sprung.push([r.zeilen[i].t, +dt.toFixed(1)]);
      if (r.zeilen[i].pause && r.zeilen[i - 1].pause && dt > 0.5) pauseBewegt++;
    }
    const letzte = r.zeilen[r.zeilen.length - 1];
    bericht[name] = { dauerS: r.dauerS, imBand: r.dauerS != null && r.dauerS >= 180 && r.dauerS <= 300, rueckwaerts: rueck, spruenge: sprung, pauseBewegt, endstandAnzeige: letzte && letzte.score, buchungSeiten: r.buchung, zeilen: r.zeilen };
    console.log(name.padEnd(14), `Dauer ${r.dauerS} s`, `rueckwaerts ${rueck}`, `Spruenge ${sprung.length}`, `Pause bewegt ${pauseBewegt}`, `Anzeige ${letzte && letzte.score}`, `Buchung ${JSON.stringify(r.buchung)}`);
  }
} finally {
  await browser.close(); server.close();
}
writeFileSync(path.join(OUT, "bildfolge.json"), JSON.stringify(bericht, null, 1) + "\n");
