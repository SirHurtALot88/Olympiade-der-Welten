// SICHTPRUEFUNG TDM "HEILEN, ABFANGEN, SUPPORT" IN DER ECHTEN APP (15.12., TDM-Benchmark P8b, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P8b); Geruest wie aufnahme-tdm-koerper-p8a.mjs.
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
  await page.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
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
  // Rollen im Spiel (zur Orientierung im Protokoll)
  hin("rollen: " + JSON.stringify(await page.evaluate(() => { const h = window.__arena.hudKampf(); return h ? h.spieler.map((s) => s.n + ":" + s.seite + ":" + s.rolle) : null; })));
  await setzePlay(true);
  await halteWenn("A.tdmRespStand().takt>=1", 120000);
  for (const [typ, name, ms] of [["heilen", "heilen", 150000], ["abfang", "abfang", 150000], ["heilen", "heilen-2", 150000], ["abfang", "abfang-2", 150000]]) {
    for (const regie of [false, true]) {
      await page.evaluate((r) => window.__arena.regieKamera(r), regie);
      await setzePlay(true);
      const ok = await halteWenn(fxMitte(typ), ms);
      hin(`${typ} ${regie ? "regie" : "totale"} gefunden: ${ok}`);
      if (ok) { await page.evaluate(() => window.__arena.tdmKoerperFriere(true)); await mach2(`${name}-${regie ? "regie" : "totale"}`); await page.evaluate(() => window.__arena.tdmKoerperFriere(false)); }
    }
  }
  // Karten mit Support-Zahlen am Ende (ein Bild der HUD-Karten, Totale)
  await page.evaluate(() => window.__arena.regieKamera(false));
  await setzeTempo(4); await setzePlay(true);
  await halteWenn("A.tdmRespStand().takt>=40", 600000); await page.waitForTimeout(500);
  await mach2("support-karten");
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const h of protokoll.hinweise) console.log("hinweis:", h);
for (const b of protokoll.bilder) console.log(b.datei, b.lese.uhr, JSON.stringify((b.lese.fx || []).filter((f) => f.typ === "heilen" || f.typ === "abfang")), JSON.stringify(b.lese.regie));
