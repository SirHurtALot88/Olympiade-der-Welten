// SICHTPRUEFUNG TDM ROLLEN-STAFFEL (T2, 20.12.): Figuren nach Rolle statt Knaeuel. Statische Seite public/mockups/battle-mode.html (kein Next-Build), Disziplin tdm, Format Respawn, kampfLeicht an.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-rollen-t2.mjs <ordner> [--name=nachher] [--rollen=an|alt] [--je=4] [--tempo=4] [--warte=7000] [--regie=an|aus] [--dsf=1]
// `--rollen=an` stellt den Hebel `tdmRollen("an")` (Stempel tdmRollen), `--rollen=alt` rechnet den Stand davor. Kader: AV_FAMILIE=<n> (3 = zwei Heiler je Seite), Standard 3.
// Bilder `<name>-<n>-1920.png` (ganze Leinwand im Standbild) und Protokoll `<name>.json`: je Bild die Orte aus `tdmKoerperStand()`, der groesste Pulk (Figuren in 100 Punkten), je Heiler Abstand zum naechsten
// Gegner und zur naechsten eigenen Figur, je Fernkaempfer/Magier Abstand zum naechsten Gegner.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";
import { sendungsrahmenAus } from "./lib/arena-anpfiff.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--"));
if (!OUT) throw new Error("Ausgabeordner fehlt");
fs.mkdirSync(OUT, { recursive: true });
const NAME = flag("name", "nachher"), ROLLEN = flag("rollen", "an"), JE = Number(flag("je", "4")), TEMPO = Number(flag("tempo", "4")), WARTE = Number(flag("warte", "7000"));
if (process.env.AV_FAMILIE == null) process.env.AV_FAMILIE = "3";
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".otf": "font/otf", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(PUBLIC, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
const protokoll = { rollen: ROLLEN, familie: process.env.AV_FAMILIE, bilder: [], konsole: [] };
try {
  const seite = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: Number(flag("dsf", "1")) });
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht&&window.__arena.tdmRollen", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate(({ fam, rollen, REGIE }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen(rollen); a.regieKamera(REGIE); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, { fam, rollen: ROLLEN, REGIE: flag("regie", "an") !== "aus" });
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const play = async (an) => { if ((await spielt()) !== an) await seite.evaluate(() => document.getElementById("play").click()); };
  const tempoSetzen = async (z) => { for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(z + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); } };
  await tempoSetzen(TEMPO); await play(true);
  for (let n = 1; n <= JE; n++) {
    await seite.waitForTimeout(n === 1 ? WARTE + 4000 : WARTE);
    await play(false);
    await seite.waitForTimeout(500);
    const st = await seite.evaluate(() => { const s = window.__arena.tdmKoerperStand(); const k = window.__arena.hudKampf && window.__arena.hudKampf(); return { s, namen: k ? k.spieler.map((x) => x.n) : null, uhr: document.getElementById("clock")?.textContent || null }; });
    const P = st.s ? st.s.pos.map((p, i) => ({ ...p, i, r: st.s.rollen[i], n: st.namen ? st.namen[i] : null })).filter((p) => !p.raus) : [];
    const d = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
    const pulk = P.length ? Math.max(...P.map((a) => P.filter((c) => d(a, c) <= 100).length)) : 0;
    const heiler = P.filter((p) => p.r === "heiler").map((h) => { const fe = P.filter((p) => p.seite !== h.seite).map((p) => d(h, p)), eig = P.filter((p) => p.seite === h.seite && p.i !== h.i).map((p) => d(h, p)); return { n: h.n, naechsterGegner: Math.round(Math.min(...fe)), naechsterEigener: Math.round(Math.min(...eig)), nahe100: P.filter((p) => p.i !== h.i && d(h, p) <= 100).length }; });
    const fern = P.filter((p) => p.r === "fernkampf" || p.r === "magie").map((h) => ({ n: h.n, rolle: h.r, naechsterGegner: Math.round(Math.min(...P.filter((p) => p.seite !== h.seite).map((p) => d(h, p)))) }));
    const datei = `${NAME}-${n}-1920.png`;
    await seite.locator("#cv").screenshot({ path: path.join(OUT, datei) });
    protokoll.bilder.push({ datei, uhr: st.uhr, lebend: P.length, groessterPulkIn100: pulk, heiler, fern, orte: P.map((p) => ({ n: p.n, r: p.r, s: p.seite, x: p.x, y: p.y })) });
    await play(true);
  }
  fs.writeFileSync(path.join(OUT, NAME + ".json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, "Uhr", x.uhr, "lebend", x.lebend, "Pulk", x.groessterPulkIn100, JSON.stringify(x.heiler.map((h) => [h.n, h.naechsterGegner, h.nahe100])));
