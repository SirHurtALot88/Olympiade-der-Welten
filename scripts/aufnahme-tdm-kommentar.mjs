// SICHTPRUEFUNG KOMMENTAR IM TDM (16.12., Modul 70-02): ein ganzes TDM-Spiel (Respawn, Tempo 1x) in der echten App.
// Produktions-Server (`npm run build`, `npm run start`) auf einer SPIELSTAND-KOPIE. Aufruf:
//   AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3337 [AV_FAMILIE=<n>] [AV_ERZWINGE=1: KI wagt Dreck, Schiri sieht alles] node scripts/aufnahme-tdm-kommentar.mjs <ordner> [--vp=1920x1080] [--max=330] [--familie=0]
// Der Cloud-Browser hat kein Audiogeraet: die Seite protokolliert jeden WIRKLICHEN play()-Aufruf der Kommentar-Dateien (Wandzeit) und sobald ein
// Satz beginnt (kommentarProbe().gespielt waechst), wird ein Bild gezogen. Ergebnis: <ordner>/kommentar-tdm.json (Zeitleiste: Ereignis, Sprecher, Text, Spielstand-Uhr)
// und je Satz ein Bild <ordner>/s<nr>-<ereignis>.jpg. Nur Beobachtung, nichts am Spiel wird veraendert.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3337", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VP = flag("vp", "1920x1080").split("x").map(Number), MAXS = Number(flag("max", "330"));
if (!SAVE || !OUT) throw new Error("AV_SAVE und Ordner noetig");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const protokoll = { konsole: [], saetze: [], meldungen: [], wiedergabe: [], ende: null };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark" });
  await ctx.addInitScript(() => {
    window.__komLog = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try {
        if (/\/audio\/kommentar\//.test(this.src) && !this.__logAn) {
          this.__logAn = true;
          const e = { url: new URL(this.src).pathname, start: Date.now(), vol: this.volume, ende: null, art: null };
          window.__komLog.push(e);
          this.addEventListener("ended", () => { e.ende = Date.now(); e.art = "ended"; });
          this.addEventListener("pause", () => { if (e.ende == null) { e.ende = Date.now(); e.art = "pause"; } });
        }
      } catch (err) { /* nur Protokoll */ }
      return orig.apply(this, arguments);
    };
  });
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
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmFormat && window.__arena.kommentarProbe, null, { timeout: 120000 });
  const fam = pruefKader();
  await page.evaluate(({ fam, erz }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (a.tdmSchiri) a.tdmSchiri("an"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); if (erz && a.tdmSchiriErzwinge) a.tdmSchiriErzwinge(true); a.setDisc("tdm"); }, { fam, erz: process.env.AV_ERZWINGE === "1" });
  await page.waitForFunction(() => window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  // Satztexte aus dem Index (id -> Text, Sprecher)
  const texte = await page.evaluate(async () => { const j = await (await fetch("/audio/kommentar/saetze/index.json")).json(); const m = {}; for (const s of j.saetze) m[s.id] = { text: s.text, sprecher: s.sprecher }; return m; });
  await page.evaluate(() => window.__arena.regieKamera(true));
  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  if (!(await spielt())) await page.evaluate(() => document.getElementById("play").click());
  const t0 = Date.now(); let gesehen = 0, silasEnde = null, vorWartend = [], eNr = 0;
  while (Date.now() - t0 < MAXS * 1000) {
    const z = await page.evaluate(() => { const k = window.__arena.kommentarProbe(); return { n: k.gespielt.length, g: k.gespielt, wartend: k.wartend, uhr: document.getElementById("clock")?.textContent || "", phase: document.getElementById("phase")?.textContent || "" }; });
    // Ereignis-Bild: sobald eine Meldung neu in der Warteschlange steht (der Satz folgt oft erst Sekunden spaeter)
    const neu = z.wartend.filter((k) => z.wartend.filter((x) => x === k).length > vorWartend.filter((x) => x === k).length).filter((k, i, a) => a.indexOf(k) === i);
    vorWartend = z.wartend;
    for (const k of neu) { eNr++; const datei = `e${String(eNr).padStart(2, "0")}-${k}.jpg`; await page.screenshot({ path: path.join(OUT, datei), type: "jpeg", quality: 82 }); protokoll.meldungen.push({ nr: eNr, ereignis: k, uhr: z.uhr, bild: datei }); }
    while (gesehen < z.n) {
      const g = z.g[gesehen], info = texte[g.id] || {};
      const nr = String(gesehen + 1).padStart(2, "0");
      const datei = `s${nr}-${g.ereignis}.jpg`;
      await page.screenshot({ path: path.join(OUT, datei), type: "jpeg", quality: 82 });
      protokoll.saetze.push({ nr: gesehen + 1, id: g.id, ereignis: g.ereignis, name: g.name, sprecher: info.sprecher, text: info.text, uhr: z.uhr, phase: z.phase, wandS: +((Date.now() - t0) / 1000).toFixed(1), bild: datei });
      if (g.ereignis === "hs_silas_ende") silasEnde = Date.now();
      gesehen++;
    }
    if (silasEnde && Date.now() - silasEnde > 9000) break;
    await page.waitForTimeout(80);
  }
  protokoll.wiedergabe = await page.evaluate(() => window.__komLog.map((e) => ({ url: e.url.replace("/audio/kommentar/", ""), start: e.start, ende: e.ende, art: e.art, vol: +e.vol.toFixed(2) })));
  protokoll.ende = await page.evaluate(() => ({ uhr: document.getElementById("clock")?.textContent, probe: window.__arena.kommentarProbe() }));
  writeFileSync(path.join(OUT, "kommentar-tdm.json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await browser.close(); }
console.log("Konsole:", JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const s of protokoll.saetze) console.log(String(s.nr).padStart(2), s.uhr, s.ereignis.padEnd(18), (s.name || "").padEnd(10), s.sprecher, "|", s.text);
