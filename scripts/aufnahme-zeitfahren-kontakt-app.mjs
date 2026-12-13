// KONTAKT-AUFNAHMEN ZEITFAHREN IN DER ECHTEN APP (H4b, 13.12.): wie aufnahme-zeitfahren-iso-app.mjs (Produktions-Server auf der Spielstand-KOPIE,
// vorbereitet mit scripts/arena-alle-disziplinen-vorbereiten.ts), aber das Rennen laeuft mit dem QA-Messhebel bahnKontakt("qa") (jede Begegnung mit
// einem Gegner wird zum Rempler, auf der Bruecke zum Sturz, im eigenen Team zum Anschieben -- derselbe Rechenweg ohne Wuerfel). Aufnahme, sobald
// das gewuenschte Ereignis im Zaehler steht: Rausgetackelt, Lava-Sturz, Support (Anschieben). 1920x1080.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3391 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-kontakt-app.mjs <ordner> <praefix>
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3391", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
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
  await page.evaluate(() => window.__arena.kulisseQa("etappe-vulkan"));
  await page.evaluate(() => window.__arena.bahnKontakt("qa"));
  await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.waitForTimeout(1500);
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  await stelle("4×");
  const WILL = [["raus", "tackel", 450], ["sturz", "sturz", 700], ["anschieben", "support", 350]];
  const fertig = new Set();
  const t0 = Date.now();
  while (fertig.size < WILL.length && Date.now() - t0 < 600000) {
    const st = await page.evaluate(() => { const k = window.__arena.bahnKontaktStand(); return { log: k.log, done: window.__arena.zfProbe().done, rennT: window.__arena.zfProbe().rennT }; });
    if (st.done) break;
    for (const [art, name, warte] of WILL) {
      if (fertig.has(art)) continue;
      const ev = st.log.find((e) => e.art === art);
      if (!ev) continue;
      fertig.add(art);
      // sofort anhalten (Ansage steht noch im Einblender), dann 1x weiterlaufen lassen und das Bild des Ereignisses selbst aufnehmen
      await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });
      await page.mouse.move(2, 2);
      await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${name}-ansage.png`) });
      await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
      await stelle("1×"); await page.waitForTimeout(warte);
      const f = `${PRAEFIX}-${name}.png`;
      await page.screenshot({ path: path.join(OUT, f) });
      protokoll.bilder.push({ name: f, ereignis: ev, rennT: st.rennT });
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${name}-spaeter.png`) });
      await stelle("4×");
    }
    await page.waitForTimeout(60);
  }
  protokoll.fertig = [...fertig];
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.fertig), JSON.stringify(protokoll.konsole.slice(0, 5)));
