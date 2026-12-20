// Aufnahmen der Stabuebergabe in der Grossen Staffel (20.12.): die Regie-Kamera haelt auf der Uebergabe eines Spitzenteams (Einstellung "Stabuebergabe", arena-engine/84-05).
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-uebergabe.mjs [Ausgabeordner]
// Normaler Arena-Pfad (battle-mode.html, bahnPodAnzeigen), 16 Teams, Saat 11, k=6. Je gefilmter Uebergabe drei Bilder: `vor` (Anlauf laeuft, Gebender kommt), `beruehrung` (der Motor bucht den
// Wechsel), `nach` (1,2 s spaeter, Uebernehmender laeuft). Schrittweite 0,1 s. Dazu eine Messzeile je Uebergabe (Abstand laut Rechnung, beide im Bild, Zoom) in `uebergabe-bericht.json`.
// Umgebung: OLY_CHROME, MAX=<Zahl Uebergaben, Standard 6>, SAAT=<Zahl, Standard 11>, ZWEI_K=1 (zusaetzlich 2560x1440 fuer die erste Uebergabe).
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const AUS = process.argv[2] || "/mnt/project-files/abnahme/staffel-uebergabe-20-12/";
fs.mkdirSync(AUS, { recursive: true });
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const NAMEN = ["Death Peaches", "Stronghold Crusaders", "Hell Raisers", "Nunchuck Ninjas", "Golden Gladiators", "Black Panthers", "Wrecking Legionnaires", "Riptide Rivers",
  "The Giants", "The Chantry", "Natures Wrath", "Mortal Sin", "Silver Soldiers", "Terrible Teachers", "Vicious & Delicious", "Project Suicide"];
const EIGEN = Number(process.env.EIGEN ?? 3);
const SAAT = Number(process.env.SAAT ?? 11), MAX = Number(process.env.MAX ?? 6);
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
const POD = () => ({ teams: TEAMS.map((k, i) => ({ name: NAMEN[i], kader: k.slice(0, 12) })), k: 6, saat: SAAT, aufstellung: null, eigeneSeite: EIGEN });

async function neueSeite(w, h) {
  const seite = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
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
  await seite.evaluate((pod) => { window.__arena.bahnPodAnzeigen("staffel", null); window.__arena.setDisc("staffel"); window.__arena.bahnPodAnzeigen("staffel", pod); window.__arena.setDisc("staffel"); document.getElementById("t2").click(); }, POD());
  // Welt und Figuren laden (Zeichnen zeigt bis dahin die Ladekarte)
  await seite.waitForFunction("(()=>{ window.__arena.sondenLauf(0); return window.__arena.staffelGross.zustand()&&!!document.querySelector('.sga'); })()", null, { timeout: 120000 });
  await seite.waitForFunction("(()=>{ const s=window.__arena.figurenStand(); return s.ohneAlleBilder.length===0||true; })()", null, { timeout: 20000 });
  for (let i = 0; i < 400; i++) { const bereit = await seite.evaluate("window.__arena.staffelGross.zustand()&&(window.__arena.sondenLauf(0),document.querySelector('#cv').toDataURL('image/png').length>20000)"); if (bereit) break; await seite.waitForTimeout(250); }
}
const zeit = (seite) => seite.evaluate("window.__arena.staffelGross.zustand().t");
const vor = (seite, sek) => seite.evaluate((s) => window.__arena.sondenLauf(Math.round(s * 60)), sek);
async function foto(seite, datei) {
  await seite.waitForTimeout(320);
  await seite.evaluate("window.__arena.sondenLauf(1)");
  await seite.waitForTimeout(80);
  const pfad = path.join(AUS, datei);
  await seite.screenshot({ path: pfad, type: "jpeg", quality: 88 });
  console.log("Bild:", pfad);
}


const sa = await neueSeite(1920, 1080);
await starten(sa);
const lies = () => sa.evaluate(() => {
  const A = window.__arena.staffelGross, S = A.zustand(), I = A.anzeige.info(), R = A.anzeige.regie();
  const ids = R.anzeigeFiguren || [];
  const byId = new Map(S.laeufer.map((u) => [u.id, u]));
  const fig = ids.map((id) => byId.get(id)).filter(Boolean);
  const team = fig.length ? S.teams[fig[0].seite] : null;
  const rang = team ? S.teams.slice().sort((a, b) => b.P - a.P).findIndex((t) => t === team) + 1 : null;
  const proj = ids.map((id) => A.regie.projektion(R, S, id)).filter(Boolean);
  const imBild = proj.map((p) => A.regie.imBild(R, p));
  return { t: S.t, einstellung: I.einstellung, ids, team: team ? team.idx : null, name: team ? team.name : null, rang, anlauf: team ? team.anlauf : false, runde: team ? team.runde : null,
    nWechsel: S.ereignisse.filter((e) => e.art === "wechsel").length, imBild, zoom: R.kam.z };
});
const bericht = [];
let aktuell = null;                       // laufende Aufnahme {team, runde, vor, beruehrung, nachT}
const gesehen = new Set();
let letzteWechsel = 0;
for (let schritt = 0; schritt < 6000 && bericht.length < MAX; schritt++) {
  await vor(sa, 0.1);
  const z = await lies();
  const neuWechsel = z.nWechsel > letzteWechsel; letzteWechsel = z.nWechsel;
  const istUe = z.einstellung === "Stabübergabe";
  if (!aktuell && istUe && z.anlauf && !gesehen.has(z.team + ":" + z.runde)) {
    gesehen.add(z.team + ":" + z.runde);
    const nr = String(bericht.length + 1).padStart(2, "0");
    aktuell = { nr, team: z.team, runde: z.runde, name: z.name, rang: z.rang, t0: z.t, berührt: false };
    await foto(sa, `${nr}-vor.jpg`);
    aktuell.vorMess = z;
  } else if (aktuell && !aktuell.berührt && neuWechsel) {
    aktuell.berührt = true; aktuell.tB = z.t;
    const ev = await sa.evaluate((t) => { const S = window.__arena.staffelGross.zustand(); const w = S.ereignisse.filter((e) => e.art === "wechsel").slice(-1)[0]; return { abstandM: w.abstandM, runde: w.runde, team: w.team, ein: w.ein, aus: w.aus }; });
    aktuell.ereignis = ev;
    aktuell.mess = z;
    await foto(sa, `${aktuell.nr}-beruehrung.jpg`);
  } else if (aktuell && aktuell.berührt && z.t >= aktuell.tB + 1.2) {
    await foto(sa, `${aktuell.nr}-nach.jpg`);
    aktuell.nach = z;
    bericht.push(aktuell); aktuell = null;
  } else if (aktuell && !aktuell.berührt && z.t > aktuell.t0 + 8) { aktuell = null; }   // Anlauf verlaufen (z. B. Kamera hat gewechselt): verwerfen
}
fs.writeFileSync(path.join(AUS, "uebergabe-bericht.json"), JSON.stringify(bericht, null, 1));
console.log(JSON.stringify(bericht.map((x) => ({ nr: x.nr, team: x.name, rang: x.rang, runde: x.ereignis && x.ereignis.runde, abstandM: x.ereignis && x.ereignis.abstandM, imBildBeruehrung: x.mess && x.mess.imBild, zoom: x.mess && +x.mess.zoom.toFixed(2) }))));
await sa.close();
if (process.env.ZWEI_K && bericht[0]) {
  const sb = await neueSeite(2560, 1440);
  await starten(sb);
  await vor(sb, bericht[0].tB - 0.3);
  await foto(sb, "01-beruehrung-2560.jpg");
  await sb.close();
}
await b.close(); server.close();
console.log(fehler ? `FEHLER: ${fehler}` : "ohne Fehler");
process.exit(fehler ? 1 : 0);
