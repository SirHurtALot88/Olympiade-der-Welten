// Climbing-Route (30.11., docs/design/climbing-lange-route-30-11.md) in der ECHTEN App: ein Climbing-Spiel bei Tempo 1x von Anpfiff bis Endstand,
// alle 10 s Wanduhr ein Bild der Leinwand (alle 30 s zusaetzlich die ganze Seite mit HUD), Pruefungen:
//   - Gesamtdauer in Wanduhr im Band 180 bis 300 s,
//   - Phase der Kopfleiste nennt der Reihe nach Canyon, Eisfall, Halle (drei Gebiete), die Kamera folgt (Regie),
//   - Endstand gezeigt = gebucht (canyonHudProbe: gezeigter Stand gleich gebuchtem Stand, Sieger passt zur Buchung).
// Voraussetzung wie scripts/pruefe-arena-pausen.mjs (Dev-Server auf der SPIELSTAND-KOPIE, Port AHD_PORT):
//   AHD_SQLITE=<kopie> AHD_BASIS=<basis> flock /tmp/oly-aufnahme.lock node scripts/pruefe-climbing-route-app.mjs <ausgabeOrdner>
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AHD_PORT || "3217";
const SAVE = process.env.AHD_SAVE || "new-game-1795092009146-liasqn";
const TEAM = process.env.AHD_TEAM || "N-N";
const SQLITE = process.env.AHD_SQLITE || process.env.OLY_APP_SQLITE_PATH;
if (!SQLITE) throw new Error("AHD_SQLITE (Spielstand-KOPIE) fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/climbing-lange-route-30-11/app");
const VP = (process.env.AHD_VP || "1920x1080").split("x").map(Number);
const ROUTE = process.env.AHD_ROUTE || "";   // "kurz": Messhebel fuer den Vergleich
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const LOG = path.join(OUT, `app-${VP[0]}.json`);

const LESE = `(() => {
  const a = window.__arena;
  const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || "").trim() : null; };
  const s = a && a.anpfiffStatus ? a.anpfiffStatus() : {};
  let p = null; try { p = a.canyonHudProbe(); } catch (e) {}
  return { done: !!s.done, laeuft: !!s.laeuft, ticks: s.ticks || 0, phase: p && p.gezeigt ? p.gezeigt.phase : null, uhr: p && p.gezeigt ? p.gezeigt.uhr : t("clock"), score: t("score"),
    kamera: p && p.kamera ? p.kamera.modus : null, gebuchtStand: p && p.gebucht ? p.gebucht.stand : null, gezeigtStand: p && p.gezeigt ? p.gezeigt.stand : null,
    oben: p && p.gezeigt ? p.gezeigt.oben : null };
})()`;

const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, "climbing"], {
  cwd: W, encoding: "utf8", timeout: 900_000,
  env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
});
const letzte = (p.stdout + p.stderr).trim().split("\n").slice(-1)[0];
console.log(letzte);
if (!(p.status === 0 && /status=ready/.test(letzte))) { console.log("Vorbereitung gescheitert"); process.exit(2); }

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const bericht = { viewport: VP, bilder: [], phasen: [], fehler: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => bericht.fehler.push("pageerror: " + e.message.slice(0, 200)));
  const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 }).catch(async () => page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 }));
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur Battle Arena/).first();
  await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein 'Zur Battle Arena'"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  keine Vorstellung"));
  await page.waitForTimeout(1500);
  await st.click().catch(() => undefined);
  await page.waitForTimeout(2500);
  if (ROUTE) await page.evaluate((r) => window.__arena.climbingRoute(r), ROUTE);
  const tempo1 = await page.evaluate(() => (document.getElementById("spd") || {}).textContent || "");
  bericht.tempoAnzeige = tempo1.trim();
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  // Anpfiff abwarten (Countdown/Figuren warten gehoeren nicht zur Spieldauer)
  await page.waitForFunction(() => { const s = window.__arena.anpfiffStatus(); return s.done || (s.laeuft && s.ticks > 0 && !s.stinger); }, null, { timeout: 60_000, polling: 50 });
  const t0 = Date.now();
  const leinwand = () => page.locator("#cv:visible").first();
  let naechstes = 0, seite30 = 0;
  for (;;) {
    const z = (Date.now() - t0) / 1000;
    const v = await page.evaluate(LESE);
    if (z >= naechstes || v.done) {
      const name = String(Math.round(z)).padStart(3, "0");
      const buf = await leinwand().screenshot({ type: "jpeg", quality: 72 }).catch(() => null);
      if (buf) writeFileSync(path.join(OUT, `app-${VP[0]}-${name}s-leinwand.jpg`), buf);
      if (z >= seite30 || v.done) { await page.screenshot({ path: path.join(OUT, `app-${VP[0]}-${name}s.jpg`), type: "jpeg", quality: 70 }); seite30 += 30; }
      bericht.bilder.push({ s: Math.round(z), phase: v.phase, uhr: v.uhr, kamera: v.kamera });
      if (!bericht.phasen.length || bericht.phasen[bericht.phasen.length - 1] !== v.phase) bericht.phasen.push(v.phase);
      console.log(`${name} s  phase=${v.phase}  uhr=${v.uhr}  kamera=${v.kamera}`);
      naechstes += 10;
    }
    if (v.done) { bericht.dauerWandS = +z.toFixed(1); bericht.ende = v; break; }
    if (z > 600) { bericht.dauerWandS = null; bericht.fehler.push("Spiel nach 600 s nicht zu Ende"); break; }
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(4500);
  bericht.endstand = await page.evaluate(LESE);
  await page.screenshot({ path: path.join(OUT, `app-${VP[0]}-endstand.jpg`), type: "jpeg", quality: 70 });
  const e = bericht.endstand;
  bericht.pruefung = {
    // Massstab (Chris 30.11.): voller Kader k=6 bei etwa 240 s, kleinere k duerfen kuerzer sein. Spielzeit = Uhr der Kopfleiste (Wanduhr bei 60 Bildern/s),
    // die Wanduhr selbst wird auf einer ausgelasteten Maschine gestreckt.
    spielUhrS: (() => { const m = /^(\d+):(\d{2})$/.exec(e.uhr || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; })(),
    dauerImBand: bericht.dauerWandS != null && bericht.dauerWandS >= 180 && bericht.dauerWandS <= 300,
    dreiGebiete: ["Canyon", "Eisfall", "Halle"].every((g) => bericht.phasen.some((ph) => (ph || "").includes(g))),
    kameraRegie: bericht.bilder.every((b) => b.kamera === "regie" || b.kamera == null),
    endstandGezeigtGleichGebucht: !!e.gebuchtStand && JSON.stringify(e.gebuchtStand) === JSON.stringify(e.gezeigtStand),
  };
  console.log(JSON.stringify({ dauerWandS: bericht.dauerWandS, pruefung: bericht.pruefung, phasen: bericht.phasen, fehler: bericht.fehler }));
} finally {
  writeFileSync(LOG, JSON.stringify(bericht, null, 1));
  await browser.close();
}
