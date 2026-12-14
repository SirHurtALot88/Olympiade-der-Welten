// TACKLE- UND LAVA-STURZ-AUFNAHMEN ZEITFAHREN IN DER ECHTEN APP (13.12., Anzeige-Fix "Tackle sichtbar machen"): wie aufnahme-zeitfahren-kontakt-app.mjs
// (Produktions-Server auf der Spielstand-KOPIE, Spieltag vorbereitet mit scripts/arena-alle-disziplinen-vorbereiten.ts), aber mit Bildfolge je Ereignis:
// sobald der Zaehler das Ereignis zeigt, laeuft das Rennen mit 1x weiter, und alle ~300 ms wird ein Bild gespeichert (plus Regie-Probe: Einstellung, Fokus).
// AV_QA: Messhebel bahnKontakt(<wert>): "qa" = viele Ereignisse (Begegnung bis 48 m), "qa1" = nur beim echten Einholen (4 m).
// Aufruf: [AV_KULISSE=<karte>] AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3391 AV_QA=qa1 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-tackle-13-12.mjs <ordner> <praefix> [--video=<ordner>] [--vp=1920x1080] [--bilder=12] [--takt=300]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3391", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P", QA = process.env.AV_QA || "qa1";
const VIDEO = flag("video", null), VP = flag("vp", "1920x1080").split("x").map(Number), BILDER = +flag("bilder", "12"), TAKT = +flag("takt", "300");
const STRECKE = flag("strecke", null);   // --strecke=<Seed-Text|fest>: Strecke der Hoellenschlund-Welt erzwingen (sonst aus dem Spiel)
const FILM = args.includes("--film"), FILM_MS = +flag("film-ms", "7000");
const WILL = (flag("ereignisse", "raus,sturz")).split(",");   // raus = Tackle, sturz = Lava-Sturz
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { qa: QA, bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
let ctx;
try {
  ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark", ...(VIDEO ? { recordVideo: { dir: VIDEO, size: { width: VP[0], height: VP[1] } } } : {}) });
  const page = await ctx.newPage(); const tStart = Date.now();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") protokoll.konsole.push(m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  await page.evaluate((k) => window.__arena.kulisseQa(k), process.env.AV_KULISSE || "etappe-vulkan");   // AV_KULISSE=<Karte>: Gebiet der Karte (z. B. etappe-pass = Frostpass, wueste-hitze = Wuestenpfad, etappe-mittelgebirge = Moorwald)
  await page.evaluate((q) => window.__arena.bahnKontakt(q), QA);
  await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
  // AV_SAAT=<zahl>: pinnt die Spielsaat (nur Aufnahme, __arena.saatQa) und baut das Rennen neu; mit AV_QA=neu ist es dann ein echtes Rennen OHNE Messhebel
  // (suchen: scripts/suche-zeitfahren-kontakt-saat.mjs). Das Kontakt-Gate "neu" muss VOR dem Neubau stehen, sonst rechnet das Rennen ohne Kontakt.
  if (process.env.AV_SAAT) { await page.evaluate((q) => window.__arena.bahnKontakt(q), QA); await page.evaluate((x) => window.__arena.saatQa(+x), process.env.AV_SAAT); await page.waitForTimeout(1000); }
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  if (STRECKE) await page.evaluate((v) => window.__arena.zfStrecke(v), STRECKE);
  const STURZ_HEBEL = process.env.AV_STURZ === "1";   // AV_STURZ=1: statt auf einen Zufallstreffer zu warten, wird kurz nach dem Start ein Lava-Sturz an der Bruecke erzwungen (bahnKontaktSturz, 64-06)
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.waitForTimeout(1500);
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  await stelle("4×");
  const fertig = new Set();
  if (STURZ_HEBEL) {
    await page.waitForFunction(() => window.__arena.zfProbe().rennT >= 11 || window.__arena.zfProbe().done, null, { timeout: 600000, polling: 50 });
    protokoll.sturzHebel = await page.evaluate(() => window.__arena.bahnKontaktSturz());
  }
  const t0 = Date.now();
  const lesen = () => page.evaluate(() => { const k = window.__arena.bahnKontaktStand(), z = window.__arena.zfProbe(), i = window.__arena.zfIsoProbe(); return { log: k.log, done: z.done, rennT: z.rennT, fokus: z.fokus, einstellung: i.einstellung, stufe: i.stufe, grund: i.grund, kamera: i.kamera, folgt: i.folgt, bild: (i.bild || []).map((q) => [q.id, Math.round(q.x), Math.round(q.y)]) }; });
  while (fertig.size < WILL.length && Date.now() - t0 < 900000) {
    const s0 = await lesen();
    if (s0.done) break;
    for (const art of WILL) {
      if (fertig.has(art)) continue;
      const ev = s0.log.find((e) => e.art === art);
      if (!ev) continue;
      fertig.add(art);
      // Bildfolge reproduzierbar: anhalten, Bild, dann jeweils TAKT ms (Wandzeit, Tempo 1x = Anzeigezeit) weiterlaufen lassen und wieder anhalten
      const umschalten = (soll) => page.evaluate((w) => { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "") !== w) p.click(); }, soll);
      if (FILM) {
        // Filmmodus: ohne Anhalten mit 1x durchlaufen lassen; die Zeitfenster (Sekunden ab Videobeginn) stehen im Protokoll zum Schneiden
        await stelle("1×"); const von = (Date.now() - tStart) / 1000 - 1;
        await page.waitForTimeout(FILM_MS);
        (protokoll.film ||= []).push({ art, von: +Math.max(0, von).toFixed(1), bis: +((Date.now() - tStart) / 1000).toFixed(1), ereignis: ev });
        await stelle("4×"); continue;
      }
      await stelle("1×"); await umschalten(false);
      for (let i = 0; i < BILDER; i++) {
        const f = `${PRAEFIX}-${art}-${String(i).padStart(2, "0")}.png`;
        await page.mouse.move(2, 2);
        const probe = await lesen(); probe.ziele = await page.evaluate(() => window.__arena.zfIsoProbe().ziele);
        await page.screenshot({ path: path.join(OUT, f) });
        protokoll.bilder.push({ f, rennT: +probe.rennT.toFixed(2), einstellung: probe.einstellung, stufe: probe.stufe, fokus: probe.fokus, grund: probe.grund, kamera: probe.kamera, bild: probe.bild, ziele: probe.ziele, ereignis: ev });
        await umschalten(true); await page.waitForTimeout(TAKT); await umschalten(false); await page.waitForTimeout(150);
      }
      await umschalten(true);
      await stelle("4×");
    }
    await page.waitForTimeout(60);
  }
  protokoll.fertig = [...fertig];
  protokoll.zeitS = Math.round((Date.now() - t0) / 1000);
} finally { await ctx?.close?.().catch(() => undefined); await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.fertig), protokoll.zeitS, "s", JSON.stringify(protokoll.konsole.slice(0, 5)));
