// BILDFOLGEN FUER DIE SICHTPRUEFUNG DES FOOTBALL-GOAL-LINE-STANDS (30.11., docs/design/football-goalline-bau-30-11.md): die Motor-Seite
// (public/mockups/battle-mode.html, ohne Dev-Server, eigener kleiner Dateiserver) mit dem Live-Kader (erste Paarung der
// Kader-Familie), Goal-Line-Stand ueber den Messhebel `footballFormat`. Szenen aus dem Ablauf (window.__arena.footballGoallineStand():
// Aufstellen, Kontakt, Lauf, Touchdown, Stand am letzten Versuch, Wechsel der Serie, Ende), dazu eine Bewegungs-Bildfolge (zehn Bilder
// im Abstand von 0,45 s) und die Bewegungs-Sonde je Feldgroesse (footballGoallineBewegung: Spruenge, Zittern, Stapeln).
//
//   flock /tmp/oly-aufnahme.lock node scripts/screenshot-football-goalline.mjs <zielordner> [--viewport=1920x1080] [--nur=lauf]
//        [--wertung=solo] [--je-seite=6] [--praefix=...] [--sonde]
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
if (!ziel) { console.error("Nutzung: node scripts/screenshot-football-goalline.mjs <zielordner>"); process.exit(1); }
const [VB, VH] = arg("viewport", "1920x1080").split("x").map(Number);
const NUR = arg("nur", "");
const WERTUNG = arg("wertung", "team");
const JE_SEITE = Number(arg("je-seite", 6));
const PRAEFIX = arg("praefix", `${WERTUNG === "solo" ? "solo" : "team"}-${JE_SEITE}v${JE_SEITE}-${VB}`);
const SONDE = process.argv.includes("--sonde");
mkdirSync(path.resolve(ziel), { recursive: true });
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten[0];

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
  const seite = await browser.newPage({ viewport: { width: VB, height: VH }, deviceScaleFactor: 1 });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript(({ heim, gast }) => { window.__olyArenaKader = { heim, gast }; }, { heim: v.heim, gast: v.gast });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  await seite.evaluate(({ w, js }) => {
    window.__arena.footballFormat({ wertung: w, jeSeite: js });
    window.__arena.setDisc("football");
  }, { w: WERTUNG, js: JE_SEITE });
  await seite.click("#t2").catch(() => {});
  await seite.waitForTimeout(1500);
  const verdeck = () => seite.evaluate(() => { for (const id of ["einlauf", "bbugcallout", "viertelpause", "hudEinblender"]) { const e = document.getElementById(id); if (e) e.hidden = true; } });
  const st = await seite.evaluate(() => window.__arena.footballGoallineStand());
  if (!st) throw new Error("kein Goal-Line-Stand aktiv");
  const alleV = st.serien.flatMap((s) => s.versuche.map((x) => ({ ...x, serie: s.nr, seite: s.seite })));
  console.log(`Goal-Line-Stand: ${st.serien.length} Serien, ${alleV.length} Versuche, Dauer ${st.dauer.toFixed(1)} s, Touchdowns ${st.td.join(":")}, Wertung ${st.wertung}`);
  const serie2 = st.serien[2], v2 = serie2.versuche[Math.min(1, serie2.versuche.length - 1)];
  const td = alleV.find((x) => x.td && x.serie >= 1) || alleV.find((x) => x.td);
  const stand = alleV.find((x) => !x.td && x.down === 4) || alleV[3];
  const szenen = [
    { name: "aufstellen", t: v2.tSnap - 0.6 },
    { name: "kontakt", t: v2.tSnap + 0.8 },
    { name: "lauf", t: v2.tSnap + 1.6 },
    ...(td ? [{ name: "touchdown", t: td.tEnde + 0.4 }] : []),
    ...(stand ? [{ name: "stand", t: stand.tEnde + 0.4 }] : []),
    { name: "wechsel", t: serie2.ende + 2.4 },
    { name: "ende", t: st.dauer + 0.5 },
  ].filter((s) => !NUR || s.name === NUR);
  const bisZu = async (t) => seite.evaluate((ziel) => {
    const s = window.__arena.footballGoallineStand();
    const ticks = Math.max(0, Math.round((ziel - s.t) * 60));
    return window.__arena.szeneSchritt(ticks);
  }, t);
  const bericht = [];
  for (const sz of szenen.sort((a, b) => a.t - b.t)) {
    await bisZu(sz.t);
    await verdeck();
    await seite.waitForTimeout(sz.name === "ende" ? 4200 : 300);
    if (sz.name === "ende") { await seite.evaluate(() => window.__arena.szeneSchritt(1)); await seite.waitForTimeout(400); }
    const out = path.join(path.resolve(ziel), `${PRAEFIX}-${sz.name}.jpg`);
    await seite.screenshot({ path: out, type: "jpeg", quality: 82 });
    await (await seite.$("#cv")).screenshot({ path: out.replace(".jpg", "-cv.jpg"), type: "jpeg", quality: 88 });
    const info = await seite.evaluate(() => ({ score: document.getElementById("score")?.textContent, clock: document.getElementById("clock")?.textContent,
      ueber: document.documentElement.scrollWidth > window.innerWidth || document.documentElement.scrollHeight > window.innerHeight }));
    const zeile = `${path.basename(out)}  t=${sz.t.toFixed(2)}  Stand ${info.score}  Uhr ${info.clock}`;
    console.log(zeile); bericht.push(zeile);
  }
  if (!NUR || NUR === "folge") {
    // Bewegungs-Bildfolge: neu aufbauen, ab dem Schnappen von Versuch 2 der dritten Serie, zehn Bilder im Abstand 0,45 s (nur die Leinwand).
    await seite.evaluate(() => window.__arena.setDisc("football"));
    await seite.waitForTimeout(600);
    const s2 = await seite.evaluate(() => window.__arena.footballGoallineStand());
    const vv = s2.serien[2].versuche[Math.min(1, s2.serien[2].versuche.length - 1)];
    await bisZu(vv.tSnap - 0.4);
    for (let i = 0; i < 10; i++) {
      if (i) await seite.evaluate(() => window.__arena.szeneSchritt(27));
      await verdeck(); await seite.waitForTimeout(120);
      await (await seite.$("#cv")).screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-folge-${String(i + 1).padStart(2, "0")}.jpg`), type: "jpeg", quality: 85 });
    }
    console.log("Bewegungs-Bildfolge: 10 Bilder ab Serie 3, Versuch", vv.down);
  }
  if (SONDE) {
    const sonde = await seite.evaluate(() => [2, 3, 4, 5, 6].flatMap((js) => [1, 7, 42].map((saat) => ({ js, saat, ...window.__arena.footballGoallineBewegung(saat, js) }))));
    writeFileSync(path.join(path.resolve(ziel), "bewegungs-sonde.json"), JSON.stringify(sonde, null, 1));
    for (const s of sonde) {
      console.log(`Sonde ${s.js} je Seite, Saat ${s.saat}: Dauer ${s.dauer} s, Spruenge ${s.spieler.reduce((a, x) => a + x.spruenge, 0)}, `
        + `max Schritt ${Math.max(...s.spieler.map((x) => x.maxSchritt)).toFixed(1)} px, Zittern ${s.spieler.reduce((a, x) => a + x.zittern, 0)}, Stapel-Ticks(<6px) ${s.stapel} (<10px ${s.stapel10}) von ${s.ticks}`);
    }
  }
  console.log("Seitenfehler:", fehler.length ? fehler.slice(0, 5) : "keine");
  writeFileSync(path.join(path.resolve(ziel), `${PRAEFIX}-bericht.txt`), bericht.join("\n") + "\nSeitenfehler: " + JSON.stringify(fehler.slice(0, 5)) + "\n");
} finally {
  if (browser) await browser.close();
  server.close();
}
