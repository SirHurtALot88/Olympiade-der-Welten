// SICHTPRUEFUNG TDM "BEZIEHUNGEN UND PERSOENLICHKEIT" (15.12., TDM-Benchmark B4, docs/design/beziehungen-b4-tdm-bau-15-12.md). Schnellweg ohne App-Build:
// `public/` per `python3 -m http.server 8777` ausliefern (im Ordner public), dann
//   AV_FAMILIE=3 node scripts/aufnahme-tdm-beziehung-b4.mjs <ordner> <praefix> [--breite=1920] [--bilder=3] [--suche=heil|rivale|ko]
// Die Seite mockups/battle-mode.html rechnet dasselbe Gefecht wie die App. Die Kader bekommen Beziehungen (wie die App sie hinter dem Stempel mitgibt): alle Mitspieler einer Seite sind Freunde (0,6), der Spieler
// auf demselben Platz der Gegenseite Erzfeind (-1), die anderen Gegner Rivalen (-0,45). AV_FAMILIE: Kaderfamilie (3 = mit zwei Heilern). Der Lauf spielt mit 4-fachem Tempo und haelt an, sobald die Sonde
// `tdmBezStand()` einen Einblender meldet (Suche nach Art), friert die Effekte ein und fotografiert die Arena-Leinwand.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
if (!OUT || !PRAEFIX) throw new Error("Ordner und Praefix noetig");
const PORT = process.env.AV_HTTP_PORT || "8777", FAM = process.env.AV_FAMILIE ?? "3";
const BREITE = Number(flag("breite", "1920")), BILDER = Number(flag("bilder", "3")), SUCHE = flag("suche", "heil,rivale,ko").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const protokoll = { familie: FAM, bilder: [], konsole: [] };
try {
  const page = await browser.newPage({ viewport: { width: BREITE, height: Math.round(BREITE * 9 / 16) }, deviceScaleFactor: Number(process.env.AV_DSF || 2) });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/mockups/battle-mode.html#t2`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmBezStand, null, { timeout: 60000 });
  const fam = JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8")).varianten[Number(FAM)];
  const heim = fam.heim.slice(0, 6).map((p) => ({ ...p })), gast = fam.gast.slice(0, 6).map((p) => ({ ...p }));
  const sicht = (eig, geg) => eig.forEach((p, i) => { p.beziehungen = {}; for (const q of eig) if (q !== p) p.beziehungen[q.n] = 0.6; geg.forEach((q, j) => { p.beziehungen[q.n] = i === j ? -1 : -0.45; }); });
  sicht(heim, gast); sicht(gast, heim);
  await page.evaluate(({ heim, gast }) => { const a = window.__arena; a.setDisc("tdm"); a.arenaKern("neu"); a.tdmFormat("respawn"); a.kaderSetzen({ heim, gast }); }, { heim, gast });
  await page.waitForTimeout(1200);
  await page.getByText(/^Arena$/).first().click();
  await page.waitForTimeout(2500);
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  await page.evaluate(() => { const s = document.getElementById("spd"); for (let i = 0; i < 8 && !/4×/.test(s.textContent || ""); i++) s.click(); });
  await setzePlay(true);
  // wartet, bis ein Einblender der gesuchten Art steht (Zeilentext), haelt an
  const finde = (muster) => page.evaluate(({ muster }) => new Promise((res) => {
    const t0 = performance.now(), re = new RegExp(muster);
    (function tick() {
      const s = window.__arena.tdmBezStand();
      const c = s.chips.find((x) => re.test(x.zeile) || re.test(x.kopf)) || (muster.startsWith("W:") ? s.schwebe.find((t) => new RegExp(muster.slice(2)).test(t)) : null);
      if (c) { setTimeout(() => { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); if (window.__arena.tdmKoerperFriere) window.__arena.tdmKoerperFriere(true); res({ chip: c, stand: window.__arena.tdmBezStand() }); }, 450); return; }
      if (performance.now() - t0 > 240000) return res(null);
      requestAnimationFrame(tick);
    })();
  }), { muster });
  const muster = { heil: "hilfe|dazwischen", rivale: "Rechnung offen", ko: "beglichen", pers: "W:stürzt sich rein|fordert ihn heraus|nutzt die Lücke|schleicht heran|muss zurück|taktischer Rückzug|flieht|taucht ab|gibt Boden auf|holt Hilfe|hält Abstand|bleibt außer|weicht dem|Beschützer:|Bollwerk:|springt|sorgt für|hält die Seinen" };
  for (let b = 0; b < BILDER; b += 1) {
    const art = SUCHE[b % SUCHE.length];
    await page.evaluate(() => { if (window.__arena.tdmKoerperFriere) window.__arena.tdmKoerperFriere(false); });
    await setzePlay(true);
    const f = await finde(muster[art]);
    await page.waitForTimeout(300);
    const datei = `${PRAEFIX}-${b + 1}-${art}-${BREITE}.png`;
    const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 400).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; if (!c) return null; c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: path.join(OUT, datei), ...(box ? { clip: box } : {}) });
    protokoll.bilder.push({ datei, art, gefunden: !!f, chips: f ? f.stand.chips : null, schwebe: f ? f.stand.schwebe : null, pers: f ? f.stand.pers : null });
  }
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, b.gefunden, JSON.stringify(b.chips), JSON.stringify(b.schwebe));
