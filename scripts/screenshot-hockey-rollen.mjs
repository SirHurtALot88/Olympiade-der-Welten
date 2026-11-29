// BILDFOLGEN FUER DIE SICHTPRUEFUNG (Hockey-Rollen-Bau 28.11., docs/design/hockey-rollen-bau-28-11.md): die Motor-Seite
// (public/mockups/battle-mode.html, ohne Dev-Server, eigener kleiner Dateiserver) bei 1920x1080, Hockey mit dem Live-Kader
// (erste Paarung der Kader-Familie) in 2 gegen 2, 3 gegen 3 und 6 gegen 6. Je Szene mehrere Frames: Szene per
// window.__arena.szeneFeldspiel(saat, situation, ab, "hockey", jeSeite) gesucht, danach mit szeneSchritt() je `schritt` Sechzigstel.
// Dazu je Feldgroesse die Bewegungs-Sonde (window.__arena.hockeyBewegungsSonde): Spruenge, Zittern, Stapeln, Torwart im Tor,
// Zeit in der eigenen Haelfte je Rolle.
//
//   flock /tmp/oly-aufnahme.lock node scripts/screenshot-hockey-rollen.mjs <zielordner> [--regel=alt] [--viewport=1920x1080]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const fest = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find((p) => existsSync(p)) || "";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg",
  ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf" };
const arg = (name, def) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${def}`).split("=")[1];
const ziel = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!ziel) { console.error("Nutzung: node scripts/screenshot-hockey-rollen.mjs <zielordner> [--regel=alt]"); process.exit(1); }
const [VB, VH] = arg("viewport", "1920x1080").split("x").map(Number);
const REGEL = arg("regel", "");
const PRAEFIX = REGEL === "alt" ? "alt" : "neu";
const NUR = arg("nur", "");
mkdirSync(path.resolve(ziel), { recursive: true });
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten[0];

const SZENEN = [
  { name: "2v2-angriff", js: 2, situation: "hk-angriff", saat: 7, ab: 20, frames: 4, schritt: 12 },
  { name: "2v2-hilfe", js: 2, situation: "hk-hilfe", saat: 7, ab: 10, frames: 4, schritt: 8 },
  { name: "3v3-angriff", js: 3, situation: "hk-angriff", saat: 7, ab: 20, frames: 4, schritt: 12 },
  { name: "3v3-hilfe", js: 3, situation: "hk-hilfe", saat: 42, ab: 10, frames: 4, schritt: 8 },
  { name: "4v4-angriff", js: 4, situation: "hk-angriff", saat: 7, ab: 20, frames: 4, schritt: 12 },
  { name: "4v4-hilfe", js: 4, situation: "hk-hilfe", saat: 42, ab: 10, frames: 4, schritt: 8 },
  { name: "6v6-angriff", js: 6, situation: "hk-angriff", saat: 7, ab: 20, frames: 4, schritt: 12 },
  { name: "6v6-hilfe", js: 6, situation: "hk-hilfe", saat: 1, ab: 10, frames: 4, schritt: 8 },
  { name: "6v6-schusslinie", js: 6, situation: "hk-schusslinie", saat: 7, ab: 10, frames: 3, schritt: 6 },
].filter((s) => !NUR || (NUR !== "boxscore" && s.name.startsWith(NUR)));

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { statSync(p); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); }
    catch { res.writeHead(404); res.end(); }
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
let browser;
try {
  browser = await chromium.launch(fest ? { executablePath: fest } : {});
  const seite = await browser.newPage({ viewport: { width: VB, height: VH }, deviceScaleFactor: Number(arg("dpr", 2)) });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript(({ heim, gast }) => { window.__olyArenaKader = { heim, gast }; }, { heim: v.heim, gast: v.gast });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  await seite.evaluate((r) => { if (r) window.__arena.hockeyRollen(r); window.__arena.setDisc("hockey"); }, REGEL || null);
  await seite.click("#t2");
  await seite.waitForTimeout(800);
  const verdeck = () => seite.evaluate(() => { for (const id of ["einlauf", "bbugcallout", "viertelpause", "hudEinblender"]) { const e = document.getElementById(id); if (e) e.hidden = true; } const c = document.querySelector(".ctrl"); if (c) c.style.visibility = "hidden"; });
  const bericht = [];
  for (const sz of SZENEN) {
    let erg = null;
    for (const saat of [sz.saat, 1, 3, 5, 11, 13, 17, 19, 23, 29]) {
      erg = await seite.evaluate(({ saat, situation, ab, js }) => window.__arena.szeneFeldspiel(saat, situation, ab, "hockey", js), { ...sz, saat });
      if (erg.gefunden) { erg.saat = saat; break; }
    }
    await verdeck();
    await seite.waitForTimeout(1400); // Kamera schwenkt nach
    for (let f = 0; f < sz.frames; f++) {
      if (f > 0) { await seite.evaluate((n) => window.__arena.szeneSchritt(n), sz.schritt); await verdeck(); await seite.waitForTimeout(250); }
      const out = path.join(path.resolve(ziel), `${PRAEFIX}-${sz.name}-${f + 1}.png`);
      await (await seite.$("#cv")).screenshot({ path: out });
      const feed = await seite.evaluate(() => [...document.querySelectorAll("#feed div")].slice(0, 3).map((d) => d.textContent));
      const zeile = `${path.basename(out)}  (gefunden=${erg.gefunden}, Saat ${erg.saat}, t=${erg.t}s) Ticker: ${JSON.stringify(feed)}`;
      console.log(zeile); bericht.push(zeile);
    }
  }
  if (!NUR || NUR === "boxscore") {
    // Boxscore mit Rolle, xGV, O und D nach Spielende (6 gegen 6).
    await seite.evaluate(() => { window.__arena.szeneFeldspiel(7, "aufbau", 9999, "hockey", 6); window.__arena.szeneSchritt(1); });
    await verdeck();
    await seite.evaluate(() => { const c = document.querySelector(".ctrl"); if (c) c.style.visibility = ""; });
    await seite.waitForTimeout(600);
    const voll = path.join(path.resolve(ziel), `${PRAEFIX}-seite-boxscore-${VB}x${VH}.png`);
    await seite.screenshot({ path: voll });
    const box = await seite.$("#wertungBox");
    console.log("Wertung-Spalten:", await seite.evaluate(() => [...document.querySelectorAll("#wkopfL th")].map((t) => t.textContent).join(" ")),
      "Regel:", await seite.evaluate(() => window.__arena.hockeyRollenStand().regel));
    if (box) await box.screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-boxscore.png`) });
    // Die schmale Wertung scrollt quer: dieselbe Tafel bis zur Spalte „Rolle" gescrollt (Rolle, xGV, O, D).
    if (box) {
      const info = await seite.evaluate(() => {
        const aus = [];
        for (const th of document.querySelectorAll("#wertungBox th")) {
          if (th.textContent.trim() !== "Rolle") continue;
          let e = th.parentElement; while (e && !(e.scrollWidth > e.clientWidth + 2)) e = e.parentElement;
          const st = getComputedStyle(th);
          if (e) { e.scrollLeft = 0; e.scrollLeft = th.getBoundingClientRect().left - e.getBoundingClientRect().left - 60; }
          aus.push(`${e ? e.id || e.className || e.tagName : "-"} ${st.display} ${e ? e.scrollLeft : ""}`);
        }
        return aus;
      });
      console.log("Scroll:", info.join(" | "));
      await seite.waitForTimeout(200);
      await box.screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-boxscore-rechts.png`) });
    }
  }
  if (!NUR) {
    // Bewegungs-Sonde je Feldgroesse (drei Saaten).
    const sonde = await seite.evaluate(() => [2, 3, 4, 6].flatMap((js) => [1, 7, 42].map((saat) => ({ saat, ...window.__arena.hockeyBewegungsSonde(saat, js) }))));
    writeFileSync(path.join(path.resolve(ziel), `${PRAEFIX}-bewegungs-sonde.json`), JSON.stringify(sonde, null, 1));
    for (const s of sonde) {
      const feld = s.spieler.filter((x) => x.rolle !== "tor");
      const jeRolle = {};
      for (const x of feld) { const r = jeRolle[x.rolle] || (jeRolle[x.rolle] = { n: 0, h: 0 }); r.n++; r.h += x.eigeneHaelfte; }
      const tw = s.spieler.filter((x) => x.rolle === "tor");
      console.log(`Sonde ${s.jeSeite} je Seite, Saat ${s.saat}: Tore ${s.tore.join(":")}, Spruenge ${s.spieler.reduce((a, x) => a + x.spruenge, 0)}, `
        + `max Schritt ${Math.max(...s.spieler.map((x) => x.maxSchrittPx))} px, Zittern je Spieler-Minute ${(s.spieler.reduce((a, x) => a + x.zitternJeMin, 0) / s.spieler.length).toFixed(2)}, `
        + `Stapel-Ticks ${s.stapelTicks}/${s.ticks}, Torwart max ${tw.map((x) => x.torwartMaxPx).join("/") || "-"} px vom Tor, eigene Haelfte je Rolle `
        + Object.entries(jeRolle).map(([r, z]) => `${r} ${(z.h / z.n * 100).toFixed(0)} %`).join(", "));
    }
    console.log("Seitenfehler:", fehler.length ? fehler.slice(0, 3) : "keine");
  }
} finally {
  if (browser) await browser.close();
  server.close();
}
