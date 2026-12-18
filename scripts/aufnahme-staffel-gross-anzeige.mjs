// Aufnahmen der Grossen Staffel, Scheibe 3 (Anzeige und Regie, 18.12.): Standbilder aus dem Entwickler-Haken window.__arena.staffelGross.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross-anzeige.mjs [Ausgabeordner]
// Dateien `03-<sache>.jpg` (Standard-Ordner /mnt/project-files/disziplin-bau/staffel/); mit TEAMS=<n> (2 bis 20) `04-n<n>-<sache>.jpg` (Start, Pulk, Gasse, Karte, Rangturm; kein Mockup, dazu die Rangturm-Messung auf der Konsole).
//   TEAMS=20 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross-anzeige.mjs [Ausgabeordner] Wie scripts/aufnahme-staffel-gross.mjs: statischer Server auf public/, Chromium
// (OLY_CHROME oder /opt/pw-browsers/chromium-1243/...), 16 Teams, Saat 11, k=6; das Rennen wird mit vor(sek) vorgefahren. Erst ein Durchgang zum Finden der Ereigniszeiten,
// dann derselbe Lauf mit den Aufnahmen. 1920x1080 alle Szenen, 2560x1440 Start, Gasse und Ueberrundung. Umgebung: OLY_CHROME, NUR=<szene,...>, BILDRATE=1 (15 s Echtzeit).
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
  "The Giants", "The Chantry", "Natures Wrath", "Mortal Sin", "Silver Soldiers", "Terrible Teachers", "Vicious & Delicious", "Project Suicide",
  "Vigilante Wranglers", "Armageddon Aftermath", "Zero Heroes", "Royal Court"];
const NTEAMS = Number(process.env.TEAMS || 16), MIT_N = process.env.TEAMS != null;
if (!(NTEAMS >= 2 && NTEAMS <= 20)) throw new Error("TEAMS muss 2 bis 20 sein");
const NAMEN_N = NAMEN.slice(0, NTEAMS);
const FARBEN = process.env.FARBEN ? JSON.parse(process.env.FARBEN) : null;   // z. B. FARBEN='["#E5564B","#E8584E","#E25A4A"]': Teamfarben vorgeben (Test des zweiten Merkmals bei aehnlichen Farben)
const familie = JSON.parse(fs.readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-arena-erweitert.json"), "utf8"));
const proTeam = new Map();
for (const v of familie.varianten) { proTeam.set(v.heimName, v.heim); proTeam.set(v.gastName, v.gast); }
const TEAMS = NAMEN_N.map((n) => proTeam.get(n));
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
let fehler = 0;
const wunsch = process.env.NUR ? new Set(process.env.NUR.split(",")) : null;
const nimm = (name) => !wunsch || wunsch.has(name);

async function neueSeite(w, h) {
  const seite = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  seite.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); });
  seite.on("console", (m) => { if (m.type() === "error" || /Staffel Zeichner/.test(m.text())) { fehler++; console.log("[console]", m.text().slice(0, 300)); } });
  seite.on("response", (r) => { if (r.status() >= 400) console.log("[http]", r.status(), r.url().slice(0, 160)); });
  await seite.goto(`${BASIS}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.staffelGross&&window.__arena.staffelGross.zeigen&&window.__arena.staffelGross.regie", null, { timeout: 120000 });
  return seite;
}
const zeigen = (seite, saat, extra = {}) => seite.evaluate(async ([teams, namen, saat2, ex]) => {
  const A = window.__arena.staffelGross;
  await A.zeigen({ teams: teams.map((t) => t.slice(0, 12)), namen: namen.slice(0, teams.length), k: 6, saat: saat2, formSaat: saat2, auto: false, eigenesTeam: 0, ...ex });
  return true;
}, [TEAMS, NAMEN, saat, { ...(FARBEN ? { farben: TEAMS.map((_, i) => FARBEN[i % FARBEN.length]) } : {}), ...extra }]);
const vor = (seite, sek) => seite.evaluate((s) => window.__arena.staffelGross.vor(s), sek);
const zeit = (seite) => seite.evaluate("window.__arena.staffelGross.zustand().t");
async function foto(seite, name, suffix = "") {
  await seite.waitForTimeout(320);
  await seite.evaluate("window.__arena.staffelGross.bild()");
  await seite.waitForTimeout(60);
  const datei = path.join(AUS, `${MIT_N ? "04-n" + NTEAMS + "-" : "03-"}${name}${suffix}.jpg`);
  await seite.screenshot({ path: datei, type: "jpeg", quality: 88 });
  console.log("Bild:", datei);
  // Rangturm: passt er ohne Ueberlauf und ohne Scrollen ins Fenster?
  const m = await seite.evaluate(() => { const r = document.querySelector(".sga-rang"); if (!r) return null; const b = r.getBoundingClientRect(), z = r.querySelectorAll(".sga-z"), z0 = z[0] && z[0].getBoundingClientRect();
    return { oben: Math.round(b.top), unten: Math.round(b.bottom), hoehe: Math.round(b.height), fenster: window.innerHeight, zeilen: z.length, zeilenHoehe: z0 ? +z0.height.toFixed(1) : 0, schrift: z[0] ? getComputedStyle(z[0]).fontSize : "",
      scrollHoehe: document.documentElement.scrollHeight, ueberlauf: r.scrollHeight > r.clientHeight + 1 || b.bottom > window.innerHeight }; });
  if (m) console.log("Rangturm:", JSON.stringify(m));
}

// Szenen finden (Kamera hat keinen Einfluss auf den Motor)
const sa = await neueSeite(1920, 1080);
await zeigen(sa, 11);
// erster Zeitpunkt, an dem der Rangturm "+1 Runde" zeigt (ueberrundet gegenueber dem Fuehrenden)
let rundeT = null, ok3 = 0;
for (let i = 0; i < 420 && rundeT == null; i++) {
  const q = await sa.evaluate(() => { window.__arena.staffelGross.vor(1); const h = window.__arena.staffelGross.hudDaten(); return { t: window.__arena.staffelGross.zustand().t, ok: h.pod.teams.some((x) => /Runde/.test(x.anzeige) && !x.ziel), fertig: h.done }; });
  ok3 = q.ok ? ok3 + 1 : 0;
  if (ok3 >= 3) rundeT = q.t;
  if (q.fertig) break;
}
await vor(sa, 900);
const r = await sa.evaluate(() => {
  const S = window.__arena.staffelGross.zustand();
  return { ev: S.ereignisse.map((e) => ({ art: e.art, t: e.t, reaktion: e.reaktion })), sieger: S.siegerT, ende: S.t };
});
const sch = await sa.evaluate("window.__arena.staffelGross.anzeige.schnitte()");
await sa.evaluate("window.__arena.staffelGross.anhalten()");
const wech = r.ev.filter((e) => e.art === "wechsel");
let dreiT = null; for (const w of wech) { const n = wech.filter((x) => x.t >= w.t && x.t <= w.t + 1.0).length; if (n >= 3) { dreiT = w.t + 1.0; break; } }
const ue = r.ev.find((e) => e.art === "ueberrundung" && e.t > 60), kon = r.ev.find((e) => ["ellbogen", "verhaken", "foul"].includes(e.art));
const stab = r.ev.find((e) => e.art === "stab_faellt"), fw = r.ev.find((e) => e.art === "fuehrungswechsel");
console.log(`Rangturm +1 Runde ab ${rundeT}`);
console.log(`Sieger ${r.sieger}, dreiWechsel ${dreiT}, Ueberrundung ${ue && ue.t}, Kontakt ${kon && kon.t + " " + kon.art}, Stab ${stab && stab.t}, Fuehrung ${fw && fw.t}, Schnitte ${sch.liste.length}`);

const plan = [["start", 0.8], ["pulk", 20]];
if (MIT_N) plan.push(["karte", 150]);
if (dreiT != null) plan.push(["gasse", dreiT + 0.6]);
if (!MIT_N && kon) plan.push(["kontakt", kon.t + 1.7]);
if (!MIT_N && ue) plan.push(["ueberrundung", ue.t + 1.0]);
if (rundeT != null) plan.push(["rangturm-runde", rundeT + 1.0]);
if (!MIT_N) plan.push(["ziel", r.sieger - 1.2]);
plan.sort((x, y) => x[1] - y[1]);
await zeigen(sa, 11);
for (const [name, t] of plan) {
  const jetzt = await zeit(sa);
  if (t > jetzt) await vor(sa, t - jetzt);
  if (name === "karte") {
    await sa.evaluate("window.__arena.staffelGross.kamera.karte(true)"); await sa.evaluate("window.__arena.staffelGross.kamera.sofort()"); await vor(sa, 0.2);
    if (nimm(name)) await foto(sa, name);
    await sa.evaluate("window.__arena.staffelGross.kamera.folge()"); await vor(sa, 0.5);
    continue;
  }
  if (nimm(name)) await foto(sa, name);
  if (!MIT_N && name === "pulk" && nimm("fokus")) {
    // Klick auf die Zeile von Platz 5: die Kamera folgt diesem Team
    await sa.click(".sga-z:nth-of-type(5)", { timeout: 5000 }).catch((e) => console.log("Klick:", e.message));
    await vor(sa, 2.5);
    await foto(sa, "fokus");
    await sa.click(".sga-regie button", { timeout: 5000 }).catch((e) => console.log("Regie-Knopf:", e.message));
    await vor(sa, 2.5);
  }
}
if (!MIT_N) { await vor(sa, 40);
await foto(sa, "ende"); }
await sa.evaluate("window.__arena.staffelGross.anhalten()");
await sa.close();

// 2560x1440
const sb = await neueSeite(2560, 1440);
await zeigen(sb, 11);
for (const [name, t] of plan.filter(([n]) => ["start", "gasse", "rangturm-runde"].concat(MIT_N ? ["pulk", "karte"] : []).includes(n))) {
  const jetzt = await zeit(sb);
  if (t > jetzt) await vor(sb, t - jetzt);
  if (name === "karte") { await sb.evaluate("window.__arena.staffelGross.kamera.karte(true)"); await sb.evaluate("window.__arena.staffelGross.kamera.sofort()"); await vor(sb, 0.2); if (nimm(name)) await foto(sb, name, "-2560"); await sb.evaluate("window.__arena.staffelGross.kamera.folge()"); continue; }
  if (nimm(name)) await foto(sb, name, "-2560");
}
await sb.evaluate("window.__arena.staffelGross.anhalten()");
await sb.close();

// Bildrate: Echtzeit
if (process.env.BILDRATE === "1") {
  const sc = await neueSeite(1920, 1080);
  await zeigen(sc, 11, { auto: true, stempel: false });
  await sc.waitForTimeout(15000);
  console.log("Bildrate:", JSON.stringify(await sc.evaluate("window.__arena.staffelGross.fps()")));
  await sc.evaluate("window.__arena.staffelGross.anhalten()");
  await sc.close();
}
// Mockup (Reiter D): gleiche Situationen
if (nimm("mockup") && !MIT_N) {
  const m = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [name, q] of [["mockup-rangturm", "&t=11"], ["mockup-ellbogen", "&t=6.2"], ["mockup-ueberrundung", "&t=21.5"]]) {
    await m.goto(`${BASIS}/mockups/staffel-varianten-15-12.html?v=D&pause=1${q}`);
    await m.waitForFunction("window.__bereit===true", null, { timeout: 60000 });
    await m.waitForTimeout(700);
    await m.screenshot({ path: path.join(AUS, `03-${name}.jpg`), type: "jpeg", quality: 85 });
  }
  await m.close();
}
console.log(`Konsolenfehler und pageerror: ${fehler}`);
await b.close();
server.close();
