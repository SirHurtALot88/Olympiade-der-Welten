// SICHTPRUEFUNG TDM "GROESSERE KAMPFFLAECHE" (15.12., TDM-Benchmark P8e, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P8e). Schnellweg ohne App-Build:
// `public/` per `python3 -m http.server 8777` ausliefern (im Ordner public), dann
//   AV_FAMILIE=1 [AV_FLAECHE=alt] node scripts/aufnahme-tdm-flaeche-p8e.mjs <ordner> <praefix> [--takte=12,30] [--breite=1920]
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
const PORT = process.env.AV_HTTP_PORT || "8777", FAM = process.env.AV_FAMILIE, ALT = process.env.AV_FLAECHE === "alt", TB_ALT = process.env.AV_TEXTBLASEN === "alt", SCHWEBE = Number(process.env.AV_SCHWEBE || 0), KNAEUEL_ALT = process.env.AV_KNAEUEL === "alt";   // AV_KNAEUEL=alt rechnet den Stand von P8e (ohne Rollen-Abstaende, P8f);   // AV_TEXTBLASEN=alt: Schwebetexte wie vor T1; AV_SCHWEBE=n: erst ab n gleichzeitigen Schwebetexten aufnehmen (Gedraenge-Moment)
const TAKTE = flag("takte", "12,30").split(",").map(Number), REGIE = flag("regie", ""), BREITE = Number(flag("breite", "1920"));   // --regie=20,45: an diesen Takten die Regie-Nahaufnahme statt der Totale
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const protokoll = { flaeche: ALT ? "alt" : "neu", familie: FAM ?? null, bilder: [], konsole: [] };
try {
  const page = await browser.newPage({ viewport: { width: BREITE, height: Math.round(BREITE * 9 / 16) }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/mockups/battle-mode.html#t2`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmFlaeche, null, { timeout: 60000 });
  const fam = FAM != null ? JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8")).varianten[Number(FAM)] : null;
  await page.evaluate(({ fam, alt, tbAlt, knAlt }) => { const a = window.__arena; a.setDisc("tdm"); a.arenaKern("neu"); a.tdmFormat("respawn"); if (alt) a.tdmFlaeche("alt"); if (tbAlt) a.tdmTextblasen("alt"); if (knAlt && a.tdmKnaeuel) a.tdmKnaeuel("alt"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); }, { fam, alt: ALT, tbAlt: TB_ALT, knAlt: KNAEUEL_ALT });
  await page.waitForTimeout(1200);
  await page.getByText(/^Arena$/).first().click();
  await page.waitForTimeout(2500);
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  const halteWenn = (cond, timeoutMs = 300000) => page.evaluate(({ cond, timeoutMs }) => new Promise((res) => {
    const f = new Function("A", "return (" + cond + ")"); const t0 = performance.now();
    (function tick() { let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ }
      if (ok) { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); return res(true); }
      if (performance.now() - t0 > timeoutMs) return res(false); requestAnimationFrame(tick); })();
  }), { cond, timeoutMs });
  const kenn = () => page.evaluate(() => { const k = window.__arena.tdmKoerperStand(); if (!k || !k.pos) return null;
    const P = k.pos.map((p, i) => ({ ...p, rolle: k.rollen[i] })).filter((p) => !p.raus), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), r = (x) => Math.round(x);
    const nah = P.filter((p) => p.rolle === "nahkampf" || p.rolle == null);
    let paare = 0, unter70 = 0; for (const s of [0, 1]) { const eig = P.filter((p) => p.seite === s); for (let i = 0; i < eig.length; i++) for (let j = i + 1; j < eig.length; j++) { paare++; if (d(eig[i], eig[j]) < 70) unter70++; } }
    const ys = nah.map((p) => p.y), mw = ys.reduce((q, y) => q + y, 0) / (ys.length || 1);
    return { stehend: P.length, nahkaempfer: nah.length, paareUnter70: unter70 + "/" + paare, yBereich: ys.length ? [r(Math.min(...ys)), r(Math.max(...ys))] : null, streuungY: r(Math.sqrt(ys.reduce((q, y) => q + (y - mw) ** 2, 0) / (ys.length || 1))),
      xBereich: nah.length ? [r(Math.min(...nah.map((p) => p.x))), r(Math.max(...nah.map((p) => p.x)))] : null }; });
  await page.evaluate(() => { const s = document.getElementById("spd"); for (let i = 0; i < 8 && !/4×/.test(s.textContent || ""); i++) s.click(); });
  await setzePlay(true);
  for (const t of TAKTE) {
    const regieAn = REGIE.split(",").map(Number).includes(t);
    const ok = await halteWenn(`A.tdmRespStand().takt>=${t}` + (SCHWEBE ? ` && A.tdmTextblasenStand(0.3).roh>=${SCHWEBE}` : ""), 400000);
    await page.evaluate((REGIE_AN) => { const a = window.__arena; if (a.regieKamera) a.regieKamera(REGIE_AN); if (a.tdmKoerperFriere) a.tdmKoerperFriere(true); }, regieAn);
    if (process.env.AV_TB_SZENE) await page.evaluate(() => window.__arena.tdmTextblasenSzene());   // T1: gleiches Text-Gedraenge vorher/nachher
    await page.waitForTimeout(400);
    if (regieAn) await page.waitForTimeout(2500);
    const datei = `${PRAEFIX}-${regieAn ? "nahaufnahme" : "totale"}-takt${t}-${BREITE}.png`;
    const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 400).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; if (!c) return null; c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: path.join(OUT, datei), ...(box ? { clip: box } : {}) });
    protokoll.bilder.push({ datei, takt: t, erreicht: ok, kenn: await kenn(), textblasen: await page.evaluate((ab) => window.__arena.tdmTextblasenStand ? window.__arena.tdmTextblasenStand(ab) : null, process.env.AV_TB_KARTEN ? "karten" : undefined) });
    await setzePlay(true);
  }
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, JSON.stringify(b.kenn), JSON.stringify(b.textblasen));
