// Aufnahmen der Grossen Staffel, Anschluss B1 (18.12.): das Liga-Rennen im NORMALEN Arena-Pfad (battle-mode.html, window.__arena.bahnPodAnzeigen("staffel", pod),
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
const AUS = process.argv[2] || "/mnt/project-files/disziplin-bau/staffel/";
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
const POD = () => ({ teams: TEAMS.map((k, i) => ({ name: NAMEN[i], kader: k.slice(0, 12) })), k: 6, saat: 11, aufstellung: null, eigeneSeite: EIGEN });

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

// Ereigniszeiten aus dem Motor (headless, gleiche Saat und Kader wie die Anzeige)
const sa = await neueSeite(1920, 1080);
const r = await sa.evaluate(([teams, saat]) => { const e = window.__arena.staffelGross.lauf(teams.map((t) => t.slice(0, 6)), saat, { k: 6, formSaat: saat }); return { ev: e.ereignisse.map((x) => ({ art: x.art, t: x.t })), sieger: e.dauerSieger, ende: e.dauerGesamt }; }, [TEAMS.map((k) => k.slice(0, 12)), 11]);
const wech = r.ev.filter((e) => e.art === "wechsel");
let dreiT = null; for (const w of wech) { const n = wech.filter((x) => x.t >= w.t && x.t <= w.t + 1.0).length; if (n >= 3) { dreiT = w.t + 1.0; break; } }
const stab = r.ev.find((e) => e.art === "stab_faellt"), fw = r.ev.filter((e) => e.art === "fuehrungswechsel")[1];
console.log(`Sieger ${r.sieger}, Ende ${r.ende}, dreiWechsel ${dreiT}, Stab ${stab && stab.t}, Fuehrung ${fw && fw.t}`);
const plan = [["start", 0.8], ["pulk", 25]];
if (dreiT != null) plan.push(["gasse", dreiT + 0.6]);
if (stab) plan.push(["stab", stab.t + 1.2]);
plan.push(["ende", r.ende + 1]);
plan.sort((x, y) => x[1] - y[1]);
await starten(sa);
for (const [name, t] of plan) {
  const jetzt = await zeit(sa);
  if (t > jetzt) await vor(sa, t - jetzt);
  if (name === "ende") { await sa.evaluate("window.__arena.sondenLauf(240)"); await sa.waitForTimeout(500); await sa.evaluate("(()=>{ const n=window.__arena; n.sondenLauf(0); })()"); }
  if (nimm(name)) await foto(sa, name);
}
await sa.close();
if (!process.env.OHNE_2560) {
  const sb = await neueSeite(2560, 1440);
  await starten(sb);
  for (const [name, t] of plan.filter(([n]) => ["start", "gasse", "ende"].includes(n))) {
    const jetzt = await zeit(sb);
    if (t > jetzt) await vor(sb, t - jetzt);
    if (name === "ende") { await sb.evaluate("window.__arena.sondenLauf(240)"); await sb.waitForTimeout(500); }
    if (nimm(name)) await foto(sb, name, "-2560");
  }
  await sb.close();
}
await b.close(); server.close();
console.log(fehler ? `FEHLER: ${fehler}` : "ohne Fehler");
process.exit(fehler ? 1 : 0);
