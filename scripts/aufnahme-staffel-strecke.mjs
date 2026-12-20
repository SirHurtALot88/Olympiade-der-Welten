// Gelaende-Rundkurs der Grossen Staffel (20.12., Stempel staffelStrecke): Aufnahme einer Engstelle mit Kampf (Abdraengen) und einer Steigung. Aufruf:
//   flock -w 3600 /tmp/oly-aufnahme.lock SAAT=11 node scripts/aufnahme-staffel-strecke.mjs [Ausgabeordner]  (Umgebung: BREITE, HOEHE, SAAT, NUR=engstelle,steigung,karte)
// Dateien `<saat>-<gebiet>-<szene>.jpg`. Unten der Rest der Kopfzeile des Vorbilds scripts/aufnahme-staffel-gross-arena.mjs (B1, 18.12.): das Liga-Rennen im NORMALEN Arena-Pfad (battle-mode.html, window.__arena.bahnPodAnzeigen("staffel", pod),
// Schritt ueber stepSpurt/sondenLauf, Zeichnen ueber draw(), Endstand ueber renderEndstandBahn), nicht ueber den Entwickler-Haken zeigen() mit eigener Leinwand.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross-arena.mjs [Ausgabeordner]
// Dateien `05-<sache>.jpg` (Standard-Ordner /mnt/project-files/disziplin-bau/staffel/), 1920x1080 alle Szenen, 2560x1440 Start, Gasse und Ende.
// Wie scripts/aufnahme-staffel-gross-anzeige.mjs: statischer Server auf public/, Chromium (OLY_CHROME oder /opt/pw-browsers/chromium-1243/...), 16 Teams, Saat 11, k=6, eigenes Team = Index 3.
// Umgebung: OLY_CHROME, NUR=<szene,...>, EIGEN=<index> (Standard 3), OHNE_2560=1.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const AUS = process.argv[2] || "/mnt/project-files/disziplin-bau/staffel/strecke-20-12/";
fs.mkdirSync(AUS, { recursive: true });
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const NAMEN = ["Death Peaches", "Stronghold Crusaders", "Hell Raisers", "Nunchuck Ninjas", "Golden Gladiators", "Black Panthers", "Wrecking Legionnaires", "Riptide Rivers",
  "The Giants", "The Chantry", "Natures Wrath", "Mortal Sin", "Silver Soldiers", "Terrible Teachers", "Vicious & Delicious", "Project Suicide"];
const EIGEN = Number(process.env.EIGEN ?? 3);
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
let fehler = 0;
const wunsch = process.env.NUR ? new Set(process.env.NUR.split(",")) : null;
const nimm = (name) => !wunsch || wunsch.has(name);
let SAAT = 11;
const POD = () => ({ teams: TEAMS.map((k, i) => ({ name: NAMEN[i], kader: k.slice(0, 12) })), k: 6, saat: SAAT, aufstellung: null, eigeneSeite: EIGEN });

async function neueSeite(w, h) {
  const seite = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DSF || 1) });
  seite.on("pageerror", (e) => { fehler++; console.log("[pageerror]", e.message); });
  seite.on("console", (m) => { if ((m.type() === "error" && !/404/.test(m.text())) || /Staffel/.test(m.text())) { fehler++; console.log("[console]", m.text().slice(0, 300)); } });
  seite.on("response", (r) => { if (r.status() >= 400) console.log("[http]", r.status(), r.url().slice(0, 160)); });
  // Layout wie die Vollflaeche der App: die Leinwand nutzt die ganze Breite, kein Seitenkopf (die App-Huelle liegt nicht in dieser Seite)
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important;margin:0!important}.kicker,h1,.lede,.tabs,.tabrow,[role=tablist]{display:none!important}body{margin:0!important;background:#0d1118!important}#cv{width:100%!important;height:auto!important}"; document.head.appendChild(st); }); });
  await seite.goto(`${BASIS}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.bahnPodAnzeigen&&window.__arena.staffelGross", null, { timeout: 120000 });
  return seite;
}
async function starten(seite) {
  await seite.evaluate((pod) => { window.__arena.staffelGross.gelaende(true); window.__arena.bahnPodAnzeigen("staffel", null); window.__arena.setDisc("staffel"); window.__arena.bahnPodAnzeigen("staffel", pod); window.__arena.setDisc("staffel"); document.getElementById("t2").click(); }, POD());
  // Welt und Figuren laden (Zeichnen zeigt bis dahin die Ladekarte)
  await seite.waitForFunction("(()=>{ window.__arena.sondenLauf(0); return window.__arena.staffelGross.zustand()&&!!document.querySelector('.sga'); })()", null, { timeout: 120000 });
  await seite.waitForFunction("(()=>{ const s=window.__arena.figurenStand(); return s.ohneAlleBilder.length===0||true; })()", null, { timeout: 20000 });
  for (let i = 0; i < 400; i++) { const bereit = await seite.evaluate("window.__arena.staffelGross.zustand()&&(window.__arena.sondenLauf(0),document.querySelector('#cv').toDataURL('image/png').length>20000)"); if (bereit) break; await seite.waitForTimeout(250); }
}
const zeit = (seite) => seite.evaluate("window.__arena.staffelGross.zustand().t");
const vor = (seite, sek) => seite.evaluate((s) => window.__arena.sondenLauf(Math.round(s * 60)), sek);
async function foto(seite, name, suffix = "") {
  await seite.waitForTimeout(320);
  await seite.evaluate("window.__arena.sondenLauf(1)");   // ein Tick: die Kopfzeile (alle 180 ms) und der Rangturm (alle 250 ms) ziehen nach
  await seite.waitForTimeout(80);
  const datei = path.join(AUS, `05-${name}${suffix}.jpg`);
  await seite.screenshot({ path: datei, type: "jpeg", quality: 88 });
  console.log("Bild:", datei);
  const m = await seite.evaluate(() => { const r = document.querySelector(".sga-rang"), cv = document.getElementById("cv"); if (!r) return null; const rb = r.getBoundingClientRect(), cb = cv.getBoundingClientRect();
    return { rangturm: [Math.round(rb.left), Math.round(rb.top), Math.round(rb.right), Math.round(rb.bottom)], leinwand: [Math.round(cb.left), Math.round(cb.top), Math.round(cb.right), Math.round(cb.bottom)], fenster: [innerWidth, innerHeight],
      scrollHoehe: document.documentElement.scrollHeight, rangturmInLeinwand: rb.bottom <= cb.bottom + 1 && rb.right <= cb.right + 1 }; });
  if (m) console.log("Mass:", JSON.stringify(m));
}



const SAAT_ENV = Number(process.env.SAAT || 11);
const BREITE = Number(process.env.BREITE || 1920), HOEHE = Number(process.env.HOEHE || 1080);
SAAT = SAAT_ENV;
const sa = await neueSeite(BREITE, HOEHE);
await starten(sa);
await sa.waitForFunction("(()=>{ window.__arena.sondenLauf(0); const z=window.__arena.staffelGrossAnzeigeStand(); return z&&(z.welt||z.ohneWelt); })()", null, { timeout: 120000 });
const gebiet = await sa.evaluate("window.__arena.staffelGrossAnzeigeStand()&&window.__arena.staffelGrossAnzeigeStand().gebiet");
console.log(`Saat ${SAAT}: Gebiet ${gebiet}`);
const profil = await sa.evaluate(() => { const S = window.__arena.staffelGross.zustand(); const G = S.kurs.gelaende; return { laenge: S.kurs.laenge, huegel: G.huegel, engstellen: G.engstellen, belag: G.belagAbschn }; });
console.log("Profil:", JSON.stringify(profil));
async function foto2(name) {
  await sa.waitForTimeout(400); await sa.evaluate("window.__arena.sondenLauf(1)"); await sa.waitForTimeout(100);
  const datei = path.join(AUS, `${SAAT}-${gebiet}-${name}.jpg`);
  await sa.screenshot({ path: datei, type: "jpeg", quality: 88 });
  console.log("Bild:", datei);
}
// Steigung: der Fuehrende steht auf dem Anstieg des ersten Huegels
if (nimm("steigung")) {
  for (let i = 0; i < 4000; i++) {
    const st = await sa.evaluate(() => { const S = window.__arena.staffelGross.zustand(); const G = S.kurs.gelaende; const l = S.teams.slice().sort((a, b) => b.P - a.P)[0]; const s = ((l.P % S.L) + S.L) % S.L; const q = G.huegel[0]; return { s, c: q.c, w: q.w, t: S.t, runde: l.runde }; });
    if (Math.abs(st.s - (st.c - st.w * 0.45)) < 1.5 && st.t > 3) { console.log("Steigung bei", JSON.stringify(st)); break; }
    await sa.evaluate("window.__arena.sondenLauf(15)");
  }
  await foto2("steigung");
  await sa.evaluate("window.__arena.sondenLauf(240)");
  await foto2("steigung-spaeter");
}
// Engstelle mit Kampf: der erste Ellbogen mit Abdraengen, dessen Ziel in einer Engstelle steht (Gelaende-Profil eng() > 0,3)
if (nimm("engstelle")) {
  let gef = null, gesehen = 0;
  for (let i = 0; i < 8000 && !gef; i++) {
    gef = await sa.evaluate((ab) => { const S = window.__arena.staffelGross.zustand(), G = S.kurs.gelaende;
      for (let k = ab; k < S.ereignisse.length; k++) { const e = S.ereignisse[k]; if (e.art !== "ellbogen" || !e.abgedraengt) continue; const u = S.laeufer.find((x) => x.id === e.ziel); const s = ((u.sg.sAbs % S.L) + S.L) % S.L; if (G.eng(s) > 0.3) return { t: e.t, s: +s.toFixed(1), eng: +G.eng(s).toFixed(2), i: k }; }
      return { gesehen: S.ereignisse.length }; }, gesehen);
    if (gef.gesehen != null) { gesehen = gef.gesehen; gef = null; await sa.evaluate("window.__arena.sondenLauf(6)"); }
  }
  console.log("Ellbogen mit Abdraengen in der Engstelle:", JSON.stringify(gef));
  await foto2("engstelle-kampf");
  await sa.evaluate("window.__arena.sondenLauf(75)");
  await foto2("engstelle-danach");
}
if (nimm("karte")) {
  await sa.evaluate("window.__arena.staffelGross.kamera.karte(true); window.__arena.staffelGross.kamera.sofort&&window.__arena.staffelGross.kamera.sofort()");
  await sa.evaluate("window.__arena.sondenLauf(30)");
  await foto2("karte");
}
// Aufprall an der Felsenwand (84-06): der erste Aufprall (mit EGAL=1 auch ohne Sturz), bei dem die Regie ihn zeigt (Kern-Regie schneidet frueh genug nur, wenn der letzte harte Schnitt 3 s zurueckliegt); Foto, wenn die Kamera da ist
if (nimm("aufprall")) {
  let gesehen = 0, gut = false;
  for (let versuch = 0; versuch < 12 && !gut; versuch++) {
    let gef = null;
    for (let i = 0; i < 12000 && !gef; i++) {
      gef = await sa.evaluate(([ab, egal]) => { const S = window.__arena.staffelGross.zustand();
        for (let k = ab; k < S.ereignisse.length; k++) { const e = S.ereignisse[k]; if (e.art === "fels_aufprall" && (e.sturz || egal)) return { t: e.t, id: e.id, sturz: e.sturz, s: e.s, dM: e.dM, wandM: e.wandM, i: k }; }
        return { gesehen: S.ereignisse.length }; }, [gesehen, process.env.EGAL === "1"]);
      if (gef.gesehen != null) { gesehen = gef.gesehen; gef = null; await sa.evaluate("window.__arena.sondenLauf(6)"); }
    }
    if (!gef) break;
    gesehen = gef.i + 1;
    console.log("Aufprall:", JSON.stringify(gef));
    await sa.evaluate("window.__arena.sondenLauf(66)");
    const ein = await sa.evaluate(() => { const R = window.__arena.staffelGross.anzeige.regie(); return R.info.einstellung + "|" + R.info.naehe; });
    const st = await sa.evaluate((id) => { const S = window.__arena.staffelGross.zustand(); const u = S.laeufer.find((x) => x.id === id); const g = u.sg; return { t: +S.t.toFixed(2), benommen: g.benommenBis > S.t, sturz: g.sturzBis > S.t, v: +g.vAct.toFixed(2), d: +g.d.toFixed(2) }; }, gef.id);
    console.log("Regie:", ein, "Zustand:", JSON.stringify(st));
    if (/Kontakt|Felsen/.test(ein) && st.benommen) { gut = true; await foto2("aufprall"); await sa.evaluate("window.__arena.sondenLauf(40)"); await foto2("aufprall-danach"); }
  }
  if (!gut) console.log("KEIN Aufprall mit Regie-Kamera gefunden");
}
if (nimm("minikarte") && wunsch) {
  // Minikarte nah: die Punkte muessen auf dem Strich der Strecke liegen (nur auf ausdrueckliche Anfrage, NUR=minikarte)
  await sa.evaluate("window.__arena.sondenLauf(3600)");
  await sa.waitForTimeout(500); await sa.evaluate("window.__arena.sondenLauf(1)"); await sa.waitForTimeout(200);
  console.log("Laeufer:", JSON.stringify(await sa.evaluate(() => { const S = window.__arena.staffelGross.zustand(); return S.teams.map((t) => { const g = t.traeger.sg; return { n: t.traeger.n, st: g.st, s: +(((g.sAbs % S.L) + S.L) % S.L).toFixed(1), d: +g.d.toFixed(2), hw: +S.kurs.breiteBei(g.sAbs).toFixed(2) }; }); })));
  const datei = path.join(AUS, `${SAAT}-${gebiet}-minikarte.png`);
  await (await sa.$(".sga-karte")).screenshot({ path: datei });
  console.log("Bild:", datei);
}
await sa.close();
await b.close(); server.close();
console.log(fehler ? `FEHLER: ${fehler}` : "ohne Fehler");
process.exit(fehler ? 1 : 0);
