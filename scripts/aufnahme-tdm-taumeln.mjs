// SICHTPRUEFUNG TDM TAUMELN (K4, 19.12.): Wanken, Sterne, Ruestungs-Schild, Stoss-Strich nur bei Naehe, Kamera haelt ueber die Regie. Statische Seite public/mockups/battle-mode.html
// (kein Next-Build), Stempel per Hebel: tdmFormat("respawn"), kampfLeicht("an"), Regie-Kamera an, Disziplin tdm. Aufruf:
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-taumeln.mjs <ordner> [--je=3] [--vps=1920x1080,2560x1440] [--tempo=4]
// Bilder je Fund: `taumeln-<n>-<phase>-<breite>.png`, Phasen treffer (FX eingefroren kurz nach dem Schlag), wanken (+1,2 s), halt (+2,6 s, Kamera noch drauf?). Protokoll `taumeln.json`:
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
  await seite.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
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
      await seite.setViewportSize({ width: w, height: h }); await seite.waitForTimeout(700); await seite.mouse.move(2, 2);
      const datei = `taumeln-${name}-${w}.png`;
      await seite.locator("#cv").screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, lese: await lese(), extra: extra || null });
    }
    await seite.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  await tempoSetzen(TEMPO); await play(true);
  const FUND = "(()=>{const s=A.tdmKoerperStand();return !!(s&&s.fx.some(f=>f.typ==='taumel'&&f.alter>0.04&&f.alter<0.3));})()";
  for (let n = 1; n <= JE; n++) {
    await play(true); await tempoSetzen(TEMPO);
    const ok = await haltWenn(FUND, 420000);
    protokoll.konsole.push("fund " + n + ": " + ok);
    if (!ok) break;
    await seite.evaluate(() => window.__arena.tdmKoerperFriere(true));
    await foto(n + "-treffer");
    await tempoSetzen(1); await play(true); await seite.waitForTimeout(1200); await seite.evaluate(() => window.__arena.tdmKoerperFriere(true)); await play(false);
    await foto(n + "-wanken");
    await play(true); await seite.waitForTimeout(1500); await seite.evaluate(() => window.__arena.tdmKoerperFriere(true)); await play(false);
    await foto(n + "-halt");
    await seite.evaluate(() => window.__arena.tdmKoerperFriere(false));
    await tempoSetzen(TEMPO);
  }
  fs.writeFileSync(path.join(OUT, "taumeln.json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, x.lese.uhr, JSON.stringify(x.lese.fx), JSON.stringify(x.lese.regie));
