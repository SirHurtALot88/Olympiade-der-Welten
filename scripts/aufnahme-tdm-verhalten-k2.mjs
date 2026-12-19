// SICHTPRUEFUNG TDM K2 VERHALTEN (19.12.): wer schiesst steht, Assassine jagt ungedeckten Fern/Heiler, Nahkaempfer schliesst die Luecke. Bilder `k2-<fund>-<n>-<a|b>-<breite>.png` plus `k2.json` (Rollen, Orte, Abstaende je Bild). Statische Seite public/mockups/battle-mode.html
// (kein Next-Build), Stempel per Hebel: tdmFormat("respawn"), kampfLeicht("an"), Regie-Kamera an, Disziplin tdm. Aufruf:
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-taumeln.mjs <ordner> [--je=3] [--vps=1920x1080,2560x1440] [--tempo=4]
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
  await seite.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmVerhalten(window.__K2ALT?'alt':null); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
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
    return { fx: k ? k.fx.filter((f) => f.typ === "taumel" || f.typ === "rempler" || f.typ === "schuss").map((f) => ({ typ: f.typ, wer: f.wer, ziel: f.ziel, abstand: f.abstand, alter: f.alter })) : null, rollen: k ? k.rollen : null, pos: k ? k.pos : null,
      regie: r ? { einstellung: r.einstellung, text: r.text, wichtigkeit: r.wichtigkeit, seit: r.seit, uhr: r.uhr, ansage: r.ansage } : null, uhr: document.getElementById("clock")?.textContent }; });
  const foto = async (name, extra) => {
    for (const [w, h] of VPS) {
      if (VPS.length > 1) { await seite.setViewportSize({ width: w, height: h }); await seite.waitForTimeout(700); }
      const datei = `k2-${name}-${w}.png`;
      await seite.locator("#cv").screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, lese: await lese(), extra: extra || null });
    }
    if (VPS.length > 1) await seite.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  await tempoSetzen(TEMPO); await play(true);
  // Funde aus Rollen und Orten (`tdmKoerperStand`): STEHT = ein Fern/Magier schiesst (fx schuss, frisch) und steht; JAGD = eine Assassine hat einen ungedeckten Fern/Magier/Heiler des Gegners in 130 Punkten
  // (kein gegnerischer Nahkaempfer in 170 um ihn); LUECKE = ein Nahkaempfer steht in 110 Punkten an einem gegnerischen Nahkaempfer, der dicht an einem eigenen Fern/Magier/Heiler ist (230).
  const LAGE = "(()=>{const s=A.tdmKoerperStand();if(!s)return null;const P=s.pos,R=s.rollen,d=(a,b)=>Math.hypot(P[a].x-P[b].x,P[b].y-P[a].y),nah=(i)=>R[i]==='nahkampf'||R[i]==='assassine'||R[i]==null,weich=(i)=>R[i]==='heiler'||R[i]==='fernkampf'||R[i]==='magie';return {s,P,R,d,nah,weich};})()";
  const FUNDE = {
    steht: "(()=>{const L=" + LAGE + ";if(!L)return false;return L.s.fx.some(f=>f.typ==='schuss'&&f.alter>0.04&&f.alter<0.3&&f.abstand>120);})()",
    jagd: "(()=>{const L=" + LAGE + ";if(!L)return false;const n=L.P.length;for(let a=0;a<n;a++){if(L.P[a].raus||L.R[a]!=='assassine')continue;for(let w=0;w<n;w++){if(L.P[w].raus||L.P[w].seite===L.P[a].seite||!L.weich(w)||L.d(a,w)>130)continue;let gedeckt=false;for(let e=0;e<n;e++){if(!L.P[e].raus&&L.P[e].seite===L.P[w].seite&&L.nah(e)&&L.d(e,w)<170)gedeckt=true;}if(!gedeckt)return true;}}return false;})()",
    luecke: "(()=>{const L=" + LAGE + ";if(!L)return false;const n=L.P.length;for(let m=0;m<n;m++){if(L.P[m].raus||!L.nah(m))continue;for(let e=0;e<n;e++){if(L.P[e].raus||L.P[e].seite===L.P[m].seite||!L.nah(e)||L.d(m,e)>110)continue;for(let w=0;w<n;w++){if(!L.P[w].raus&&L.P[w].seite===L.P[m].seite&&L.weich(w)&&L.d(e,w)<230)return true;}}}return false;})()",
  };
  const welche = flag("funde", "steht,jagd,luecke").split(",");
  for (const art of welche) {
    for (let n = 1; n <= JE; n++) {
      await play(true); await tempoSetzen(TEMPO);
      const ok = await haltWenn(FUNDE[art], 240000);
      protokoll.konsole.push(art + " " + n + ": " + ok);
      if (!ok) break;
      await foto(art + "-" + n + "-a");
      await tempoSetzen(1); await play(true);
      await seite.waitForTimeout(1200);
      await foto(art + "-" + n + "-b"); await play(false);
      await tempoSetzen(TEMPO);
      await play(true); await seite.waitForTimeout(2500);   // weiter bis zum naechsten Fund, nicht denselben Augenblick zweimal
    }
  }
  fs.writeFileSync(path.join(OUT, "k2.json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, x.lese.uhr);
