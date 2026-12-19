// SICHTPRUEFUNG TDM K3 PUSTE UND RUECKZUG (19.12.): Keuchen (ausser Atem) und Rueckzug ohne Heiler (weg vom Gegner). Bilder `k3-<fund>-<n>-<a|b>-<breite>.png` plus `k3.json` (Rollen, Orte, naechster Gegner und Abstand je Bild). Statische Seite public/mockups/battle-mode.html
// (kein Next-Build), Stempel per Hebel: tdmFormat("respawn"), kampfLeicht("an"), Regie-Kamera an, Disziplin tdm. Aufruf:
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-puste-k3.mjs <ordner> [--je=1] [--funde=keuch,weg] [--vps=1920x1080,2560x1440] [--tempo=4]
// Bilder je Fund: `taumeln-<n>-<phase>-<breite>.png`, Phasen treffer (sofort nach dem Fund), wanken (+0,4 s), halt (+1,0 s), alles ohne Einfrieren. Protokoll `taumeln.json`:
// Abstand (Spielfeldpunkte) Angreifer-Ziel aus dem Stoss-Strich, Ruestungsstufe, Kamera-Einstellung (regieStand) je Bild.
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
const VPS = flag("vps", "1920x1080").split(",").map((v) => v.split("x").map(Number));
const JE = Number(flag("je", "3")), TEMPO = Number(flag("tempo", "4"));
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
const protokoll = { bilder: [], konsole: [] };
try {
  const seite = await b.newPage({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: Number(flag("dsf", "1")) });
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmVerhalten(null); a.tdmPuste(null); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const play = async (an) => { if ((await spielt()) !== an) await seite.evaluate(() => document.getElementById("play").click()); };
  const tempoSetzen = async (z) => { for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(z + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); } };
  const haltWenn = (cond, ms) => seite.evaluate(({ cond, ms }) => new Promise((res) => { const f = new Function("A", "return (" + cond + ")"); const t0 = performance.now();
    (function tick() { let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ } if (ok) { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); return res(true); }
      if (performance.now() - t0 > ms) return res(false); requestAnimationFrame(tick); })(); }), { cond, ms });
  const lese = () => seite.evaluate(() => { const A = window.__arena, k = A.tdmKoerperStand(), r = A.regieStand ? A.regieStand() : null;
    return { fx: k ? k.fx.filter((f) => f.typ === "keuch" || f.typ === "ziel").map((f) => ({ typ: f.typ, wer: f.wer, ziel: f.ziel, abstand: f.abstand, alter: f.alter })) : null, rollen: k ? k.rollen : null, pos: k ? k.pos : null, naechster: k ? (() => { const o = {}; for (const f of k.fx) { if (f.typ !== 'keuch' && !(f.typ === 'ziel' && f.ziel === -1)) continue; let wer = f.wer; if (f.typ === 'ziel') { let bd = 1e9; k.pos.forEach((q, i) => { if (q.raus) return; const dd = Math.hypot(q.x - f.zx, q.y - f.zy); if (dd < bd) { bd = dd; wer = i; } }); } const p = k.pos[wer]; if (!p) continue; let best = null; k.pos.forEach((q, i) => { if (q.raus || q.seite === p.seite) return; const dd = Math.round(Math.hypot(q.x - p.x, q.y - p.y)); if (!best || dd < best.abstand) best = { gegner: i, abstand: dd }; }); o[f.typ + ':' + wer] = best; } return o; })() : null,
      regie: r ? { einstellung: r.einstellung, text: r.text, wichtigkeit: r.wichtigkeit, seit: r.seit, uhr: r.uhr, ansage: r.ansage } : null, uhr: document.getElementById("clock")?.textContent }; });
  const foto = async (name, extra) => {
    for (const [w, h] of VPS) {
      if (VPS.length > 1) { await seite.setViewportSize({ width: w, height: h }); await seite.waitForTimeout(700); }
      const datei = `k3-${name}-${w}.png`;
      await seite.locator("#cv").screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, lese: await lese(), extra: extra || null });
    }
    if (VPS.length > 1) await seite.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  await tempoSetzen(TEMPO); await play(true);
  // Funde: KEUCH = eine Figur ist gerade ausser Atem gegangen (Effekt keuch, frisch); WEG = ein Rueckzug ohne Heiler (Effekt ziel mit Zielpunkt statt Figur, frisch). Der Gegner steht in 300 Punkten (Regel wegNah).
  const FUNDE = {
    keuch: "(()=>{const s=A.tdmKoerperStand();const r=A.regieStand&&A.regieStand();return !!(s&&r&&/außer Atem/.test(r.text||'')&&s.fx.filter(f=>f.typ==='keuch').length===1&&s.fx.some(f=>f.typ==='keuch'&&f.alter>0.1&&f.alter<0.4));})()",
    weg: "(()=>{const s=A.tdmKoerperStand();if(!s)return false;return s.fx.some(f=>f.typ==='ziel'&&f.farbe==='#9be39b'&&f.alter>0.05&&f.alter<0.5);})()",
  };
  const welche = flag("funde", "keuch,weg").split(",");
  for (const art of welche) {
    for (let n = 1; n <= JE; n++) {
      await play(true); await tempoSetzen(TEMPO);
      const ok = await haltWenn(FUNDE[art], 300000);
      protokoll.konsole.push(art + " " + n + ": " + ok);
      if (!ok) break;
      if (flag("totale", art === "weg" ? "1" : "0") === "1") await seite.evaluate(() => window.__arena.regieKamera(false));   // Rueckzug: Totale (die Regie haelt nicht immer darauf), Akteur und Gegner stehen im Bild
      await foto(art + "-" + n + "-a");
      await tempoSetzen(1); await play(true);
      await seite.waitForTimeout(1200);
      await foto(art + "-" + n + "-b"); await play(false);
      await seite.evaluate(() => window.__arena.regieKamera(true));
      await tempoSetzen(TEMPO);
      await play(true); await seite.waitForTimeout(2500);   // weiter bis zum naechsten Fund, nicht denselben Augenblick zweimal
    }
  }
  fs.writeFileSync(path.join(OUT, "k3.json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, x.lese.uhr);
