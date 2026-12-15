// SICHTPRUEFUNG TDM "HINDERNISSE UND FALLEN" (15.12., TDM-Benchmark P9, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P9). Schnellweg ohne App-Build:
// `public/` per `python3 -m http.server 8777` ausliefern (im Ordner public), dann
//   AV_FAMILIE=1 node scripts/aufnahme-tdm-hindernis-p9.mjs <ordner> <praefix> [--breite=1920] [--regie=1]
// Die Seite mockups/battle-mode.html (Tab Arena) rechnet dasselbe Gefecht wie die App (Hebel arenaKern("neu"), tdmFormat("respawn")). AV_FAMILIE: Kaderfamilie aus
// data/generated/kaderfamilie-live-save.json (1 = nur Nahkaempfer, 3 = mit zwei Heilern). AV_FLAECHE=alt rechnet das Feld von P8d (tdmFlaeche("alt")).
// Bilder: die Arena-Leinwand je Takt als PNG; dazu Kennzahlen aus der Sonde tdmKoerperStand() (pos in Leinwandpunkten) im Protokoll <praefix>.json.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
if (!OUT || !PRAEFIX) throw new Error("Ordner und Praefix noetig");
const PORT = process.env.AV_HTTP_PORT || "8777", FAM = process.env.AV_FAMILIE, ALT = process.env.AV_FLAECHE === "alt";
const TAKTE = flag("takte", "12,30").split(",").map(Number), REGIE = flag("regie", ""), BREITE = Number(flag("breite", "1920"));   // --regie=20,45: an diesen Takten die Regie-Nahaufnahme statt der Totale
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const protokoll = { hindernis: "neu", familie: FAM ?? null, bilder: [], konsole: [] };
try {
  const page = await browser.newPage({ viewport: { width: BREITE, height: Math.round(BREITE * 9 / 16) }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/mockups/battle-mode.html#t2`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmHindernisStand, null, { timeout: 60000 });
  const fam = FAM != null ? JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8")).varianten[Number(FAM)] : null;
  await page.evaluate(({ fam, alt }) => { const a = window.__arena; a.setDisc("tdm"); a.arenaKern("neu"); a.tdmFormat("respawn"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); }, { fam, alt: ALT });
  await page.waitForTimeout(1200);
  await page.getByText(/^Arena$/).first().click();
  await page.waitForTimeout(2500);
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  const halteWenn = (cond, timeoutMs = 300000, verzugMs = 0) => page.evaluate(({ cond, timeoutMs, verzugMs }) => new Promise((res) => {
    const f = new Function("A", "return (" + cond + ")"); const t0 = performance.now();
    (function tick() { let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ }
      if (ok) { setTimeout(() => { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); res(true); }, verzugMs); return; }
      if (performance.now() - t0 > timeoutMs) return res(false); requestAnimationFrame(tick); })();
  }), { cond, timeoutMs, verzugMs });
  const kenn = () => page.evaluate(() => { const k = window.__arena.tdmKoerperStand(); if (!k || !k.pos) return null;
    const P = k.pos.map((p, i) => ({ ...p, rolle: k.rollen[i] })).filter((p) => !p.raus), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), r = (x) => Math.round(x);
    const nah = P.filter((p) => p.rolle === "nahkampf" || p.rolle == null);
    let paare = 0, unter70 = 0; for (const s of [0, 1]) { const eig = P.filter((p) => p.seite === s); for (let i = 0; i < eig.length; i++) for (let j = i + 1; j < eig.length; j++) { paare++; if (d(eig[i], eig[j]) < 70) unter70++; } }
    const ys = nah.map((p) => p.y), mw = ys.reduce((q, y) => q + y, 0) / (ys.length || 1);
    return { stehend: P.length, nahkaempfer: nah.length, paareUnter70: unter70 + "/" + paare, yBereich: ys.length ? [r(Math.min(...ys)), r(Math.max(...ys))] : null, streuungY: r(Math.sqrt(ys.reduce((q, y) => q + (y - mw) ** 2, 0) / (ys.length || 1))),
      xBereich: nah.length ? [r(Math.min(...nah.map((p) => p.x))), r(Math.max(...nah.map((p) => p.x)))] : null }; });
  await page.evaluate(() => { const s = document.getElementById("spd"); for (let i = 0; i < 8 && !/4×/.test(s.textContent || ""); i++) s.click(); });
  const stand = () => page.evaluate(() => window.__arena.tdmHindernisStand());
  const foto = async (name, regieAn, wartenMs) => {
    await page.evaluate(() => { const a = window.__arena; if (a.tdmKoerperFriere) a.tdmKoerperFriere(false); });
    await page.waitForTimeout(wartenMs);
    await page.evaluate((r) => { const a = window.__arena; if (a.regieKamera) a.regieKamera(r); if (a.tdmKoerperFriere) a.tdmKoerperFriere(true); }, regieAn);
    await page.waitForTimeout(regieAn ? 2600 : 300);
    const datei = `${PRAEFIX}-${name}-${BREITE}.png`;
    const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 400).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: path.join(OUT, datei), ...(box ? { clip: box } : {}) });
    protokoll.bilder.push({ datei, takt: await page.evaluate(() => window.__arena.tdmRespStand().takt), stand: await stand(), pos: await page.evaluate(() => { const k = window.__arena.tdmKoerperStand(); return k ? k.pos.map((p) => ({ x: p.x, y: p.y, s: p.seite, raus: p.raus })) : null; }) });
    await page.evaluate(() => { const a = window.__arena; if (a.regieKamera) a.regieKamera(false); if (a.tdmKoerperFriere) a.tdmKoerperFriere(false); });
    await setzePlay(true);
  };
  // --folge=<bedingung>: ohne Pause N Bilder im Abstand (ms) ab dem Moment, in dem die Bedingung gilt (Tempo bleibt wie eingestellt)
  const FOLGE = flag("folge", "");
  if (FOLGE) {
    const bedingung = FOLGE === "falle" ? `A.tdmHindernisStand().falle.stufe==="warn"` : FOLGE === "wand" ? `A.tdmHindernisStand().waende.some(w=>w.hp.some(h=>h>0&&h<16))` : FOLGE;
    await page.evaluate(() => { const s = document.getElementById("spd"); for (let i = 0; i < 8 && !/1×/.test(s.textContent || ""); i++) s.click(); });
    await setzePlay(true);
    const warte = await page.waitForFunction((c) => { try { return !!new Function("A", "return (" + c + ")")(window.__arena); } catch (e) { return false; } }, bedingung, { timeout: 300000, polling: 50 }).then(() => true, () => false);
    const N = Number(flag("n", "12")), ABST = Number(flag("abstand", "450"));
    const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 400).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    for (let i = 0; i < N; i++) {
      const datei = `${PRAEFIX}-folge-${String(i).padStart(2, "0")}.png`;
      await page.screenshot({ path: path.join(OUT, datei), clip: box });
      protokoll.bilder.push({ datei, stand: await stand() });
      await page.waitForTimeout(ABST);
    }
    writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
    await browser.close();
    console.log("folge fertig", warte);
    process.exit(0);
  }
  await setzePlay(true);
  const REG = flag("regie", "") === "1";
  const DRIN = (n) => `(()=>{const s=A.tdmHindernisStand(),k=A.tdmKoerperStand(); if(!s||!k||s.falle.stufe!=="an"||s.falle.alterMs>450)return false; const F=s.falle; return k.pos.filter(p=>!p.raus&&((p.x-F.x)/F.rx)**2+((p.y-F.y)/F.ry)**2<=1).length>=${n};})()`;
  const alle = [
    ["01-totale-anfang", `A.tdmRespStand().takt>=2`, 100, false],
    ["02-wand-riss", `A.tdmHindernisStand().waende.some(w=>w.hp.some(h=>h>0&&h<16))`, 150, false],
    ["03-wand-bricht", `A.tdmHindernisStand().waende.some(w=>w.hp.some(h=>h===0))`, 90, false],
    ["04-wand-truemmer", `A.tdmHindernisStand().waende.some(w=>w.hp.some(h=>h===0))`, 700, false],
    ["05-falle-warnung", `A.tdmHindernisStand().falle.stufe==="warn"`, 250, false],
    ["06-falle-stacheln", `A.tdmHindernisStand().falle.stufe==="an"&&A.tdmHindernisStand().falle.alterMs<300`, 450, false],
    ["07-falle-trifft", DRIN(2), 100, false, 180],
    ["08-wand-schuss", `A.tdmKoerperStand().fx.some(f=>f.typ==="schuss"&&(f.zx===560||f.zx===680)&&f.alter<0.6)`, 0, false],
    ["09-wand-bricht-regie", `A.tdmHindernisStand().waende.some(w=>w.hp.filter(h=>h===0).length>=2)`, 200, true],
  ];
  const nur = flag("schritte", "").split(",").filter(Boolean);
  const schritte = alle.filter(([n]) => !nur.length || nur.includes(n.slice(0, 2)));
  for (const [name, cond, warte, regie, verzug] of schritte) {
    if (regie && !REG) continue;
    const ok = await halteWenn(cond, 240000, verzug || 0);
    if (!ok) { protokoll.bilder.push({ datei: name, nicht_erreicht: true }); await setzePlay(true); continue; }
    await foto(name, regie, warte);
    await page.waitForTimeout(500);
  }
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, b.nicht_erreicht ? "NICHT ERREICHT" : JSON.stringify(b.stand));
