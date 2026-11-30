// BILDFOLGEN FUER DIE SICHTPRUEFUNG DES GEWICHTHEBEN „DIE SCHICHT“ (29.11., docs/design/gewichtheben-schicht-bau-29-11.md): die
// Motor-Seite (public/mockups/battle-mode.html, ohne Dev-Server, eigener kleiner Dateiserver) mit dem Live-Kader (erste Paarung
// der Kader-Familie), die Schicht ueber den Messhebel `gewichthebenFormat`. Szenen aus der Schicht (window.__arena.sandsackParSzene(): Auftakt, Aufstellung,
// Schichtbeginn, Hoehepunkte (Rutscher, Pause, Wechsel, Direktuebergabe), Ende), dazu eine Bewegungs-Bildfolge (zehn Bilder im Abstand
// von 0,45 s).
//
//   flock /tmp/oly-aufnahme.lock node scripts/screenshot-gewichtheben-schicht.mjs <zielordner> [--viewport=1920x1080] [--nur=lauf]
//        [--wertung=solo] [--je-seite=6] [--praefix=...] [--dsf=2]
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
if (!ziel) { console.error("Nutzung: node scripts/screenshot-gewichtheben-schicht.mjs <zielordner>"); process.exit(1); }
const [VB, VH] = arg("viewport", "1920x1080").split("x").map(Number);
const NUR = arg("nur", "");
const WERTUNG = arg("wertung", "team");
const JE_SEITE = Number(arg("je-seite", 6));
const PRAEFIX = arg("praefix", `${WERTUNG === "solo" ? "solo" : "team"}-${JE_SEITE}v${JE_SEITE}-${VB}`);
const DSF = Number(arg("dsf", 1));
const SONDE_BIS = Number(arg("sonde-bis", 179));
const SPRUNG_PX = Number(arg("sprung", 45));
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
  const seite = await browser.newPage({ viewport: { width: VB, height: VH }, deviceScaleFactor: DSF });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript(({ heim, gast }) => { window.__olyArenaKader = { heim, gast }; }, { heim: v.heim, gast: v.gast });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  await seite.evaluate(({ w, js }) => {
    window.__arena.gewichthebenFormat({ wertung: w, jeSeite: js });
    window.__arena.setDisc("gewichtheben");
  }, { w: WERTUNG, js: JE_SEITE });
  await seite.click("#t2").catch(() => {});
  await seite.waitForTimeout(1500);
  const verdeck = () => seite.evaluate(() => { for (const id of ["einlauf", "bbugcallout", "viertelpause", "hudEinblender"]) { const e = document.getElementById(id); if (e) e.hidden = true; } const c = document.querySelector(".ctrl"); if (c) c.style.visibility = "hidden"; });
  const lies = () => seite.evaluate(() => window.__arena.sandsackParSzene(0));
  const st0 = await lies();
  if (!st0) throw new Error("keine Schicht aktiv");
  console.log(`Schicht: Gesamt ${st0.gesamt} s, Schicht ab ${st0.laufVon} s, Hupe ${st0.schlussVon} s`);
  const hp = (typ, nach = 0) => st0.hoehepunkte.find((h) => h.typ === typ && h.t > nach);
  const rut = hp("rutscher", 10), pau = hp("pause", 10), wec = hp("wechsel", 10), dir = hp("direkt", 10);
  const T0 = st0.laufVon;
  const szenen = [
    { name: "auftakt", t: 1.5 },
    { name: "aufstellung", t: st0.laufVon - 3 },
    { name: "start", t: T0 + 4 },
    { name: "lauf", t: T0 + 40 },
    ...(rut ? [{ name: "rutscher", t: T0 + rut.t + 0.5 }] : []),
    ...(pau ? [{ name: "pause", t: T0 + pau.t + 0.6 }] : []),
    ...(wec ? [{ name: "wechsel", t: T0 + wec.t + 0.8 }] : []),
    ...(dir ? [{ name: "direkt", t: T0 + dir.t + 0.3 }] : []),
    { name: "spaet", t: T0 + 135 },
    { name: "ende", t: st0.gesamt + 0.6 },
  ].filter((s) => !NUR || s.name === NUR);
  const bisZu = async (t) => { const s = await lies(); return seite.evaluate((d) => window.__arena.sandsackParSzene(d), Math.max(0, t - s.t)); };
  const bericht = [];
  for (const sz of szenen.sort((a, b) => a.t - b.t)) {
    await bisZu(sz.t);
    await verdeck();
    await seite.waitForTimeout(sz.name === "ende" ? 4500 : 350);
    const out = path.join(path.resolve(ziel), `${PRAEFIX}-${sz.name}.jpg`);
    await seite.screenshot({ path: out, type: "jpeg", quality: 82 });
    await (await seite.$("#cv")).screenshot({ path: out.replace(".jpg", "-cv.jpg"), type: "jpeg", quality: 88 });
    const info = await seite.evaluate(() => ({ score: document.getElementById("score")?.textContent, clock: document.getElementById("clock")?.textContent, esieger: document.getElementById("esieger")?.textContent, kmitte: document.getElementById("kmitte")?.textContent, suffix: document.getElementById("klsuffix")?.textContent,
      ueber: document.documentElement.scrollWidth > window.innerWidth || document.documentElement.scrollHeight > window.innerHeight }));
    const zeile = `${path.basename(out)}  t=${sz.t.toFixed(2)}  Stand ${info.score}  Uhr ${info.clock}  Kopf ${info.suffix}  Kaderleiste ${info.kmitte}  Banner ${info.esieger}  Seitenscroll ${info.ueber}`;
    console.log(zeile); bericht.push(zeile);
  }
  if (!NUR || NUR === "folge") {
    await seite.evaluate(({ w, js }) => { window.__arena.gewichthebenFormat({ wertung: w, jeSeite: js }); window.__arena.setDisc("gewichtheben"); }, { w: WERTUNG, js: JE_SEITE });
    await seite.waitForTimeout(600);
    const s2 = await lies();
    await bisZu(s2.laufVon + 60);
    for (let i = 0; i < 10; i++) {
      if (i) await seite.evaluate(() => window.__arena.sandsackParSzene(0.45));
      await verdeck(); await seite.waitForTimeout(120);
      await (await seite.$("#cv")).screenshot({ path: path.join(path.resolve(ziel), `${PRAEFIX}-folge-${String(i + 1).padStart(2, "0")}.jpg`), type: "jpeg", quality: 85 });
    }
    console.log("Bewegungs-Bildfolge: 10 Bilder ab Schichtsekunde 60");
  }
  if (process.argv.includes("--sonde")) {
    // BEWEGUNGS-SONDE: die Schicht in 0,05-s-Schritten durchlaufen (je Schritt ein gezeichnetes Bild), Figurenorte lesen; gezaehlt werden
    // Spruenge (> 45 px zwischen zwei Schritten), Zittern (Richtungswechsel in x bei kleinem Weg) und Stapel (zwei Figuren < 6 px in derselben Reihe).
    await seite.evaluate(({ w, js }) => { window.__arena.gewichthebenFormat({ wertung: w, jeSeite: js }); window.__arena.setDisc("gewichtheben"); }, { w: WERTUNG, js: JE_SEITE });
    await seite.waitForTimeout(600);
    const s3 = await lies();
    await bisZu(1);
    const letzte = new Map(); let spruenge = 0, stapel = 0, maxSchritt = 0, schritte = 0; const beispiele = [], stapelBsp = []; const lauf = new Map(); let laengster = 0, laeufeUeber1s = 0;
    for (let t = 0; t < SONDE_BIS; t += 0.05) {
      // Je Schritt warten, bis wirklich ein neues Bild gezeichnet wurde (`letzteFiguren` ist je Bild ein neues Feld), sonst misst die Sonde
      // bei Rechnerlast uebersprungene Bilder als Spruenge.
      const f = await seite.evaluate(async () => {
        const A = window.__arena; const vorher = A.sandsackParSzene(0).figuren;
        A.sandsackParSzene(0.05);
        for (let i = 0; i < 60; i++) { await new Promise((res) => requestAnimationFrame(res)); const jetzt = A.sandsackParSzene(0).figuren; if (jetzt !== vorher) return jetzt || []; }
        return A.sandsackParSzene(0).figuren || [];
      });
      const r = null;
      for (const q of f) {
        const k = q.n, v = letzte.get(k);
        if (v && v.reihe === q.reihe) { const d = Math.hypot(q.x - v.x, q.y - v.y); schritte++; if (d > maxSchritt) maxSchritt = d; if (d > SPRUNG_PX) { spruenge++; if (beispiele.length < 8) beispiele.push({ n: k, t: +t.toFixed(2), d: Math.round(d), dx: q.x - v.x, dy: q.y - v.y, reihe: q.reihe }); } }
        letzte.set(k, q);
      }
      for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) if (f[i].reihe === f[j].reihe && f[i].side === f[j].side && Math.hypot(f[i].x - f[j].x, f[i].y - f[j].y) < 6) { stapel++; if (stapelBsp.length < 12) stapelBsp.push({ t: +t.toFixed(2), a: f[i].n, b: f[j].n, reihe: f[i].reihe, d: Math.round(Math.hypot(f[i].x - f[j].x, f[i].y - f[j].y)) }); }
      // Laenge der Stapel-Laeufe je Paar (aufeinanderfolgende Schritte unter 6 px).
      const jetzt = new Set();
      for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) if (f[i].reihe === f[j].reihe && f[i].side === f[j].side && Math.hypot(f[i].x - f[j].x, f[i].y - f[j].y) < 6) jetzt.add(f[i].n + "|" + f[j].n);
      for (const k of jetzt) lauf.set(k, (lauf.get(k) || 0) + 1);
      for (const [k, n] of [...lauf]) if (!jetzt.has(k)) { laengster = Math.max(laengster, n); if (n * 0.05 >= 1) laeufeUeber1s++; lauf.delete(k); }
      void r;
    }
    const sondeB = { jeSeite: JE_SEITE, wertung: WERTUNG, schritte, spruenge, maxSchrittPx: Math.round(maxSchritt), stapelTicks: stapel, laengsterStapelLaufSek: +(Math.max(laengster, ...[...lauf.values()]) * 0.05).toFixed(2), stapelLaeufeUeber1s: laeufeUeber1s, beispiele, stapelBsp: stapelBsp.slice(0, 4) };
    writeFileSync(path.join(path.resolve(ziel), `${PRAEFIX}-bewegungs-sonde.json`), JSON.stringify(sondeB, null, 1));
    console.log("Bewegungs-Sonde:", JSON.stringify(sondeB));
  }
  // Lesesonde des Arena-HUDs des Hosts (hudErlebnis): Duelle, Spielerzeilen, Stand im Mass der Buchung.
  const sonde = await seite.evaluate(() => { try { const h = window.__arena.hudErlebnis(); return { seiten: h.seiten, wertungsModus: h.wertungsModus, gewichthebenFormat: h.gewichthebenFormat, duelle: h.duelle, spieler: h.spieler.slice(0, 3) }; } catch (e) { return { fehler: String(e) }; } });
  writeFileSync(path.join(path.resolve(ziel), `${PRAEFIX}-hud-sonde.json`), JSON.stringify(sonde, null, 1));
  console.log("HUD-Sonde:", JSON.stringify(sonde).slice(0, 300));
  console.log("Seitenfehler:", fehler.length ? fehler.slice(0, 5) : "keine");
  writeFileSync(path.join(path.resolve(ziel), `${PRAEFIX}-bericht.txt`), bericht.join("\n") + "\nSeitenfehler: " + JSON.stringify(fehler.slice(0, 5)) + "\n");
} finally {
  if (browser) await browser.close();
  server.close();
}
