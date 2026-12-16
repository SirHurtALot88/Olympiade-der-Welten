// P8e (15.12.): AV_FLAECHE=alt rechnet das Feld von P8d (tdmFlaeche("alt")), AV_PAARE=alt den Stand von P8c.
// SICHTPRUEFUNG TDM "FRONT-LINIE, RUECKZUG, AUSWEICHEN" IN DER ECHTEN APP (15.12., TDM-Benchmark P8c, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P8c); Geruest wie aufnahme-tdm-support-p8b.mjs.
// Produktions-Server (`npm run build`, `npm run start`) auf einer SPIELSTAND-KOPIE, in deren season_states die Stempel arenaKern und tdmFormat auf
// {seasonId, wechsel:[{ab:null, format:"neu"}]} stehen. Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3337 node scripts/aufnahme-tdm-support-p8b.mjs <ordner> <praefix> [--vps=1920x1080,2560x1440]
// Bilder: reihen (Totale kurz nach dem Anpfiff: Reihen je Rolle), nahkampf (Nahkampf-Treffer, Kamera auf dem Angreifer, beide Figuren im Bild), schuss (Fernschuss im Flug mit Schusslinie),
// zielwechsel (Neubewertung: heller Strich und „Neues Ziel“), rempler / block (falls im Spiel vorkommend). Dazu je Bild die Rollen, Abstaende (Leinwandpunkte) und die Effekt-Sonde `tdmKoerperStand()` im Protokoll (<praefix>.json).
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3337", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
if (!SAVE || !OUT || !PRAEFIX) throw new Error("AV_SAVE, Ordner und Praefix noetig");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [], hinweise: [] };
const hin = (t) => { protokoll.hinweise.push(t); console.log('hinweis:', t); };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(600000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined);
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 180000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 }).catch(() => undefined);
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmFormat, null, { timeout: 120000 });
  // der Spieltag der Kopie hat kein TDM (CF1): Disziplin per setDisc("tdm") in die Arena legen (Aufnahme-Artefakt)
  // Kader (15.12.): Standard ist eine Paarung aus data/generated/kaderfamilie-mit-bild.json (jeder Spieler hat die volle PixelLab-Figur; AV_FAMILIE=3: zwei Heiler je Seite, damit Heilen im Bild vorkommt); AV_KADER=spieltag zeigt den Kader des Spieltags.
  const fam = pruefKader();   // 15.12.: Kader MIT Bild (data/generated/kaderfamilie-mit-bild.json), AV_FAMILIE=<n> waehlt die Paarung, AV_KADER=spieltag den Kader des Spieltags
  await page.evaluate(({ fam, alt, flaecheAlt }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (alt) a.tdmPaare("alt"); if (flaecheAlt) a.tdmFlaeche("alt"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, { fam, alt: process.env.AV_PAARE === "alt", flaecheAlt: process.env.AV_FLAECHE === "alt" });
  await page.waitForFunction(() => window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  const tempoText = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const setzeTempo = async (z) => { for (let i = 0; i < 8 && !(await tempoText()).includes(z + "×"); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  const halteWenn = (cond, timeoutMs = 300000) => page.evaluate(({ cond, timeoutMs }) => new Promise((res) => {
    const f = new Function("A", "return (" + cond + ")");
    const t0 = performance.now();
    (function tick() {
      let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ }
      if (ok) { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); return res(true); }
      if (performance.now() - t0 > timeoutMs) return res(false);
      requestAnimationFrame(tick);
    })();
  }), { cond, timeoutMs });
  // Lesestand: Rollen und Orte je Figur (Leinwandpunkte), Effekte, Uhr
  const lese = () => page.evaluate(() => { const A = window.__arena, k = A.tdmKoerperStand(); const h = A.hudKampf && A.hudKampf();
    return { stand: k, spieler: h ? h.spieler.map((s) => ({ n: s.n, seite: s.seite, rolle: s.rolle })) : null, uhr: document.getElementById("clock")?.textContent }; });
  const mach = async (name, extra) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await page.mouse.move(2, 2);
      const datei = `${PRAEFIX}-${name}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, lese: await lese(), extra: extra || null });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  const fxBedingung = (typ, art) => `(()=>{const s=A.tdmKoerperStand();return !!(s&&s.fx.some(f=>f.typ==='${typ}'&&${art ? `f.art==='${art}'&&` : ""}f.alter>0.1&&f.alter<0.5));})()`;

  // Lesestand je Bild: Rollen, Effekte mit Abstand (Leinwandpunkte, 66 = 1,5 m), Regie-Einstellung und Support-Zahlen der Karten.
  const lese2 = () => page.evaluate(() => { const A = window.__arena, k = A.tdmKoerperStand(), h = A.hudKampf && A.hudKampf(), r = A.regieStand && A.regieStand();
    return { fx: k ? k.fx : null, rollen: k ? k.rollen : null, support: h ? h.spieler.map((s) => ({ n: s.n, seite: s.seite, rolle: s.rolle, support: s.support, leben: s.leben })) : null,
      regie: r ? { einstellung: r.regie && r.regie.einstellung, text: r.regie && r.regie.text } : null, uhr: document.getElementById("clock")?.textContent }; });
  const mach2 = async (name, extra) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await page.mouse.move(2, 2);
      const datei = `${PRAEFIX}-${name}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, lese: await lese2(), extra: extra || null });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  const fxMitte = (typ) => `(()=>{const s=A.tdmKoerperStand();return !!(s&&s.fx.some(f=>f.typ==='${typ}'&&f.alter>0.35&&f.alter<0.6));})()`;
  await setzeTempo(1);
  hin("rollen: " + JSON.stringify(await page.evaluate(() => { const h = window.__arena.hudKampf(); return h ? h.spieler.map((s) => s.n + ":" + s.seite + ":" + s.rolle) : null; })));
  // Kennzahlen je Bild aus der Sonde `tdmKoerperStand()` (pos in Leinwandpunkten): Heiler hinter der Front, naechster Verbuendeter, Paare unter 70, Effekt-Abstaende.
  const kenn = () => page.evaluate(() => { const A = window.__arena, k = A.tdmKoerperStand(); if (!k || !k.pos) return null;
    const P = k.pos.map((p, i) => ({ ...p, rolle: k.rollen[i] })).filter((p) => !p.raus), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), r = (x) => Math.round(x);
    const seiten = [0, 1].map((s) => { const eig = P.filter((p) => p.seite === s), nah = eig.filter((p) => p.rolle === "nahkampf" || p.rolle == null), richt = s % 2 === 0 ? 1 : -1, cx = nah.length ? nah.reduce((q, p) => q + p.x, 0) / nah.length : null;
      return { seite: s, nahkaempfer: nah.length, heilerHinterFront: eig.filter((p) => p.rolle === "heiler").map((h) => (cx == null ? null : r((cx - h.x) * richt))),
        naechsterVerbuendeter: eig.map((p) => r(Math.min(...eig.filter((q) => q !== p).map((q) => d(p, q))))), }; });
    let paare = 0, unter70 = 0; for (const s of [0, 1]) { const eig = P.filter((p) => p.seite === s); for (let i = 0; i < eig.length; i++) for (let j = i + 1; j < eig.length; j++) { paare++; if (d(eig[i], eig[j]) < 70) unter70++; } }
    return { seiten, paareUnter70: unter70 + "/" + paare, fx: k.fx.map((f) => ({ typ: f.typ, art: f.art, abstand: f.abstand })) }; });
  const bild = async (name, regie) => { await page.evaluate((r) => window.__arena.regieKamera(r), regie); await page.evaluate(() => window.__arena.tdmKoerperFriere(true)); await mach2(name); { const k = await kenn(); for (const b of protokoll.bilder.slice(-VPS.length)) b.kenn = k; } await page.evaluate(() => window.__arena.tdmKoerperFriere(false)); };
  await setzePlay(true);
  await halteWenn("A.tdmRespStand().takt>=1", 120000);
  await page.evaluate(() => window.__arena.regieKamera(false));
  // P8d: Totale 6 gegen 6 im Nahkampf (Takt 12, 30), Nahaufnahme per Regie an einem Treffer, Einblender bei Rueckzug/Ausweichen.
  await halteWenn("A.tdmRespStand().takt>=12", 120000); await bild("totale-takt12", false);
  await setzePlay(true); await halteWenn("A.tdmRespStand().takt>=30", 300000); await bild("totale-takt30", false);
  await setzePlay(true);
  await halteWenn("A.tdmRespStand().takt>=20", 200000);   // Regie-Nahaufnahme: die Regie rahmt das gerade wichtigste Ereignis (Treffer, Ausschaltung)
  await bild("nahaufnahme", true);
  if (process.env.AV_FAMILIE != null) {
    await page.evaluate(() => window.__arena.regieKamera(false)); await setzePlay(true);
    const ok2 = await halteWenn("(()=>{const s=A.tdmKoerperStand();return !!(s&&s.fx.some(f=>f.typ==='ziel'&&f.alter>0.2&&f.alter<0.5));})()", 250000);
    hin("Rueckzug-Strich gefunden: " + ok2);
    if (ok2) await bild("einblender-rueckzug", false);
  }
  await page.evaluate(() => window.__arena.regieKamera(false)); await setzeTempo(4); await setzePlay(true);
  await halteWenn("A.tdmRespStand().takt>=60", 600000); await page.waitForTimeout(500);
  await bild("takt60", false);
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const h of protokoll.hinweise) console.log("hinweis:", h);
for (const b of protokoll.bilder) console.log(b.datei, b.lese.uhr, JSON.stringify(b.kenn));
