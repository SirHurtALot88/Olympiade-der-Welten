// SICHTPRUEFUNG TDM "SCHIRIS" (15.12., Baustein P10, docs/design/schiri-tdm-15-12.md). Schnellweg ohne App-Build:
// `public/` per `python3 -m http.server 8777` ausliefern (im Ordner public), dann
//   AV_FAMILIE=3 node scripts/aufnahme-tdm-schiri-p10.mjs <ordner> <praefix> [--breite=1920] [--bilder=3] [--suche=zeit:falle,gelb:camp,frei]
// ACHTUNG: erst kaderSetzen, dann setDisc("tdm") (umgekehrt laeuft der Kader des Spieltags, kahle Figuren); EIN Bild je Lauf (--bilder=1 --suche=gelb|zeit|rot). AV_ERZWINGE=1: die KI wagt jeden moeglichen Dreck und der Schiri sieht ihn (Hebel tdmSchiriErzwinge).
// Die Seite mockups/battle-mode.html rechnet dasselbe Gefecht wie die App. Die Kader bekommen Beziehungen (wie die App sie hinter dem Stempel mitgibt): alle Mitspieler einer Seite sind Freunde (0,6), der Spieler
// auf demselben Platz der Gegenseite Erzfeind (-1), die anderen Gegner Rivalen (-0,45). AV_FAMILIE: Kaderfamilie (3 = mit zwei Heilern). Der Lauf spielt mit 4-fachem Tempo (AV_TEMPO=1 fuer natuerliches Tempo) und haelt an, sobald die Sonde
// `tdmSchiriStand()` einen Einblender meldet (Suche nach Art), friert die Effekte ein und fotografiert die Arena-Leinwand.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
if (!OUT || !PRAEFIX) throw new Error("Ordner und Praefix noetig");
const TEMPO = process.env.AV_TEMPO || "4";   // 1 = natuerliches Tempo (so sieht es ein Spieler), 4 = Suchlauf
const APP = process.env.AV_SAVE || "", APP_PORT = process.env.AV_PORT || "3337";
const PORT = process.env.AV_HTTP_PORT || "8777", FAM = process.env.AV_FAMILIE ?? "3";
const BREITE = Number(flag("breite", "1920")), BILDER = Number(flag("bilder", "3")), SUCHE = flag("suche", "zeit:falle,gelb:camp,frei").split(",");
// Kader: Pruefkader mit Bild (PR #2345, data/generated/kaderfamilie-mit-bild.json, keine kahlen Figuren); AV_KADER_DATEI waehlt eine andere Datei; ohne beide die Live-Save-Familie.
const KADER_DATEI = process.env.AV_KADER_DATEI || ["data/generated/kaderfamilie-mit-bild.json", "data/generated/kaderfamilie-live-save.json"].find(existsSync);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const protokoll = { familie: FAM, bilder: [], konsole: [] };
try {
  const page = await browser.newPage({ viewport: { width: BREITE, height: Math.round(BREITE * 9 / 16) }, deviceScaleFactor: Number(process.env.AV_DSF || 2) });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  if (APP) {   // gebaute App (npm run build/start, Spielstand-Kopie mit Stempeln arenaKern, tdmFormat, spielerBeziehungenRegel = neu): Weg wie aufnahme-tdm-paare-p8d.mjs
    page.setDefaultTimeout(600000);
    await page.goto(`http://localhost:${APP_PORT}/foundation?view=matchday-arena&team=${process.env.AV_TEAM || "D-P"}&saveId=${APP}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
    const zur = page.getByText(/Zur (Battle )?Arena/i).first();
    await zur.waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined);
    await zur.click().catch(() => undefined);
    const st = page.getByTestId("arena-vorstellung-start");
    await Promise.race([st.waitFor({ state: "visible", timeout: 180000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 })]).catch(() => undefined);
    if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
    await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 }).catch(() => undefined);
  } else {
    await page.goto(`http://localhost:${PORT}/mockups/battle-mode.html#t2`, { waitUntil: "load" });
  }
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmSchiriStand, null, { timeout: 120000 });
  const fam = JSON.parse(readFileSync(KADER_DATEI, "utf8")).varianten[Number(FAM)];
  const heim = fam.heim.slice(0, 6).map((p) => ({ ...p })), gast = fam.gast.slice(0, 6).map((p) => ({ ...p }));
  const sicht = (eig, geg) => eig.forEach((p, i) => { p.beziehungen = {}; for (const q of eig) if (q !== p) p.beziehungen[q.n] = 0.6; geg.forEach((q, j) => { p.beziehungen[q.n] = i === j ? -1 : -0.45; }); });
  sicht(heim, gast); sicht(gast, heim);
  await page.evaluate(({ heim, gast, erz }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (a.tdmSchiri) a.tdmSchiri("an"); if (erz && a.tdmSchiriErzwinge) a.tdmSchiriErzwinge(true); a.kaderSetzen({ heim, gast }); a.setDisc("tdm"); }, { heim, gast, erz: !!process.env.AV_ERZWINGE });
  await page.waitForTimeout(1500);
  if (!APP) { await page.getByText(/^Arena$/).first().click(); await page.waitForTimeout(2500); }
  else { await page.waitForFunction(() => window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 }); await page.waitForTimeout(1500); }
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  await page.evaluate((tempo) => { const s = document.getElementById("spd"); for (let i = 0; i < 8 && !new RegExp(tempo + "×").test(s.textContent || ""); i++) s.click(); }, TEMPO);
  await setzePlay(true);
  // wartet, bis die gesuchte Karte steht (Sonde tdmSchiriStand), wartet 450 ms (Einblender blendet ein), haelt an
  // Suche `karte[:art]`: gelb|zeit|rot (Pfiff mit Karte) oder frei (Hinweis „nicht gesehen“), dazu optional die Art des Drecks (camp|heiler|falle).
  const finde = (suche) => page.evaluate(({ suche, maxMs }) => new Promise((res) => {
    const [karte, art] = suche.split(":");
    const t0 = performance.now();
    (function tick() {
      const s = window.__arena.tdmSchiriStand();
      window.__schG = window.__schG || {};
      if (s && s.letzt && s.letzt.aktiv) { const k = (s.letzt.sym === "frei" ? "frei" : s.karte) + ":" + s.letzt.art; window.__schG[k] = (window.__schG[k] || 0) + 1; }
      const passt = s && s.boxen.length && s.letzt && s.letzt.aktiv && (karte === "frei" ? s.letzt.sym === "frei" : s.karte === karte && s.pfeift) && (!art || s.letzt.art === art);
      if (passt) { setTimeout(() => { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); if (window.__arena.tdmKoerperFriere) window.__arena.tdmKoerperFriere(true); res({ stand: window.__arena.tdmSchiriStand() }); }, 450); return; }
      if (performance.now() - t0 > maxMs) return res({ stand: null, gesehen: window.__schG || {}, erzwungen: window.__arena.tdmSchiriStand() });
      requestAnimationFrame(tick);
    })();
  }), { suche, maxMs: Number(process.env.AV_SUCHE_MS || 420000) });
  for (let b = 0; b < BILDER; b += 1) {
    const art = SUCHE[b % SUCHE.length];
    await page.evaluate(() => { if (window.__arena.tdmKoerperFriere) window.__arena.tdmKoerperFriere(false); });
    await setzePlay(true);
    const f = await finde(art);
    await page.waitForTimeout(300);
    const datei = `${PRAEFIX}-${b + 1}-${art.replace(":", "-")}-${BREITE}.png`;
    const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 400).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; if (!c) return null; c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: path.join(OUT, datei), ...(box ? { clip: box } : {}) });
    protokoll.bilder.push({ datei, art, gefunden: !!(f && f.stand), stand: f ? f.stand : null, rest: f && !f.stand ? f : null });
  }
  protokoll.gesehen = await page.evaluate(() => window.__schG || {});
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, b.gefunden, JSON.stringify(b.stand));
