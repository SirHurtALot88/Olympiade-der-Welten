// Aufnahmen der Grossen Staffel, Scheibe 2 (Zeichnung, 18.12.): Standbilder bei 1920x1080 aus dem Entwickler-Haken window.__arena.staffelGross.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross.mjs [Ausgabeordner]
// Standard-Ordner: /mnt/project-files/disziplin-bau/staffel/ (Netzlaufwerk, mit Schraegstrich am Ende). Dateien `02-<sache>.jpg`.
// Ablauf: lokaler Webserver auf public/ (nicht file://, die Figuren laden nur ueber http), Chromium, battle-mode.html laden, 16 Teams aus
// data/generated/kaderfamilie-arena-erweitert.json (alle Spieler dort haben volle Figuren), feste Saat. Das Rennen wird NICHT in Echtzeit
// abgewartet: `staffelGross.vor(sek)` fahert Motor und Kamera in festen Schritten vor, danach ein Standbild. Je k (6 und 2) laeuft zuerst ein
// Durchgang bis zum Ende (nur die Ereigniszeiten lesen), dann derselbe Lauf noch einmal mit den Aufnahmen an den gefundenen Stellen.
// Zusaetzlich: Bildrate (BILDRATE=1: 12 Sekunden Echtzeit im Hintergrund-Takt) und das Mockup (Reiter D) in gleicher Situation.
// Umgebung: OLY_CHROME (Pfad zu Chromium), K (nur ein k), NUR (nur diese Szenen, kommagetrennt), BILDRATE=1.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const AUS = process.argv[2] || "/mnt/project-files/disziplin-bau/staffel/";
fs.mkdirSync(AUS, { recursive: true });
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);

const NAMEN = ["Death Peaches", "Stronghold Crusaders", "Hell Raisers", "Nunchuck Ninjas", "Golden Gladiators", "Black Panthers", "Wrecking Legionnaires", "Riptide Rivers",
  "The Giants", "The Chantry", "Natures Wrath", "Mortal Sin", "Silver Soldiers", "Terrible Teachers", "Vicious & Delicious", "Project Suicide"];
const familie = JSON.parse(fs.readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-arena-erweitert.json"), "utf8"));
const proTeam = new Map();
for (const v of familie.varianten) { proTeam.set(v.heimName, v.heim); proTeam.set(v.gastName, v.gast); }
const TEAMS = NAMEN.map((n) => proTeam.get(n));
if (TEAMS.some((t) => !t)) throw new Error("Team fehlt in kaderfamilie-arena-erweitert.json");

const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".otf": "font/otf", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(PUBLIC, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASIS = `http://127.0.0.1:${server.address().port}`;

const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const seite = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
let fehler = 0;
seite.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); });
seite.on("console", (m) => { if (m.type() === "error" || /Staffel Zeichner/.test(m.text())) { fehler++; console.log("[console]", m.text().slice(0, 300)); } });
seite.on("response", (r) => { if (r.status() >= 400) console.log("[http]", r.status(), r.url().slice(0, 160)); });
await seite.goto(`${BASIS}/mockups/battle-mode.html`);
await seite.waitForFunction("window.__arena&&window.__arena.staffelGross&&window.__arena.staffelGross.zeigen", null, { timeout: 120000 });
console.log("Haken:", await seite.evaluate("Object.keys(window.__arena.staffelGross).join(',')"));

const wunsch = process.env.NUR ? new Set(process.env.NUR.split(",")) : null;
const nimm = (name) => !wunsch || wunsch.has(name);
async function foto(name) {
  await seite.evaluate("window.__arena.staffelGross.bild()");
  const datei = path.join(AUS, `02-${name}.jpg`);
  await seite.screenshot({ path: datei, type: "jpeg", quality: 88 });
  console.log("Bild:", datei);
}
const zeigen = (k, saat, extra = {}) => seite.evaluate(async ([teams, namen, k2, saat2, ex]) => {
  const A = window.__arena.staffelGross;
  await A.zeigen({ teams: teams.map((t) => t.slice(0, 12)), namen, k: k2, saat: saat2, formSaat: saat2, auto: false, ...ex });
  return true;
}, [TEAMS, NAMEN, k, saat, extra]);
const vor = (sek) => seite.evaluate((s) => window.__arena.staffelGross.vor(s), sek);
const zeit = () => seite.evaluate("window.__arena.staffelGross.zustand().t");

// Szenen finden: ein Durchgang bis zum Ende, nur Ereigniszeiten
async function szenen(k, saat) {
  await zeigen(k, saat);
  await seite.evaluate("window.__arena.staffelGross.vor(900)");
  const r = await seite.evaluate(() => {
    const S = window.__arena.staffelGross.zustand();
    const ev = S.ereignisse.map((e) => ({ art: e.art, t: e.t, wer: e.wer, wen: e.wen, team: e.team, abstandM: e.abstandM }));
    return { ev, sieger: S.siegerT, ende: S.t };
  });
  await seite.evaluate("window.__arena.staffelGross.anhalten()");
  const wech = r.ev.filter((e) => e.art === "wechsel");
  let gasseT = null, best = 0;
  for (const w of wech) { const n = wech.filter((x) => Math.abs(x.t - w.t) <= 3).length; if (n > best) { best = n; gasseT = w.t; } }
  const ue = r.ev.find((e) => e.art === "ueberrundung");
  const el = r.ev.find((e) => ["ellbogen", "verhaken", "foul", "abprall"].includes(e.art));
  console.log(`k=${k}: Sieger ${r.sieger}, Ende ${r.ende}, dichtester Wechsel ${gasseT} (${best} in 6 s), erste Ueberrundung ${ue ? ue.t : "-"}, erster Kontakt ${el ? el.t + " " + el.art : "-"}`);
  return { gasseT, ueT: ue ? ue.t : null, kontaktT: el ? el.t : null, sieger: r.sieger, ende: r.ende };
}

const K = process.env.K ? [Number(process.env.K)] : [6, 2];
for (const k of K) {
  const saat = 11;
  const sz = await szenen(k, saat);
  const plan = [];
  if (k === 6) {
    plan.push(["start", 0.6], ["start-sekunden", 4], ["pulk-kurve", 14], ["gasse", sz.gasseT != null ? sz.gasseT + 0.5 : 35], ["ziel", sz.sieger - 1.8]);
    if (sz.kontaktT != null) plan.push(["kontakt", sz.kontaktT + 0.9]);
    if (sz.ueT != null) plan.push(["ueberrundung", sz.ueT + 1]);
  } else {
    plan.push(["k2-gasse", sz.gasseT != null ? sz.gasseT + 0.5 : 35]);
    if (sz.ueT != null) plan.push(["k2-ueberrundung", sz.ueT + 1]);
  }
  plan.sort((a, c) => a[1] - c[1]);
  await zeigen(k, saat, { spur: k === 6 });
  for (const [name, t] of plan) {
    const jetzt = await zeit();
    if (t > jetzt) await vor(t - jetzt);
    if (nimm(name)) await foto(name);
  }
  if (k === 6 && nimm("karte")) {
    await seite.evaluate("window.__arena.staffelGross.kamera.karte(true)");
    for (let i = 0; i < 40; i++) await vor(0.1);
    await foto("karte");
    await seite.evaluate("window.__arena.staffelGross.kamera.folge()");
  }
  if (k === 6) {
    await vor(2000);
    const spur = await seite.evaluate("(()=>{const s=window.__arena.staffelGross.sichtSpur();return s&&{saat:s.saat,bilder:s.bilder.length,ereignisse:s.ereignisse.length,arten:[...new Set(s.ereignisse.map(e=>e.art))],maxBildPx:Math.max(0,...s.ereignisse.map(e=>e.bildPx)),max:s.ereignisse.slice(0,3)}})()");
    console.log("SichtSpur:", JSON.stringify(spur));
  }
  await seite.evaluate("window.__arena.staffelGross.anhalten()");
}

// Bildrate: Echtzeit, Hintergrund-Takt (12 s), k=6, Spitzenkamera
if (process.env.BILDRATE === "1") {
  await zeigen(6, 11, { auto: true, stempel: false, messen: process.env.MESSEN === "1" });
  await seite.waitForTimeout(15000);
  console.log("Bildrate:", JSON.stringify(await seite.evaluate("window.__arena.staffelGross.fps()")));
  await seite.evaluate("window.__arena.staffelGross.anhalten()");
}

// Mockup (Reiter D) in gleicher Situation zum Vergleich
if (nimm("mockup")) {
  const m = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [name, q] of [["mockup-gasse", "&t=11"], ["mockup-karte", "&karte=1"], ["mockup-start", "&t=1"]]) {
    await m.goto(`${BASIS}/mockups/staffel-varianten-15-12.html?v=D&pause=1${q}`);
    await m.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
    await m.waitForTimeout(700);
    await m.screenshot({ path: path.join(AUS, `02-${name}.jpg`), type: "jpeg", quality: 85 });
  }
  await m.close();
}
console.log(`Konsolenfehler und pageerror: ${fehler}`);
await b.close();
server.close();
