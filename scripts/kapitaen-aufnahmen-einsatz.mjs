// SICHTPRUEFUNG KAPITAEN, Teil 2 (12.12.): Einsatzliste mit Captain-Auswahl und Spieltagswertung mit Spalte Captain, je 1920x1080 und 2560x1440.
//   KA_SAVE=<saveId> KA_TEAM=D-P KA_PORT=3391 flock -w 1800 /tmp/oly-aufnahme.lock node scripts/kapitaen-aufnahmen-einsatz.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const PORT = process.env.KA_PORT || "3391";
const SAVE = process.env.KA_SAVE;
const TEAM = process.env.KA_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/kapitaen-bau-07-12");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const seite = (page) => page.evaluate(() => { const se = document.scrollingElement; return { seitenscroll: se.scrollWidth > innerWidth + 1 || se.scrollHeight > innerHeight + 1, masse: [se.scrollWidth, se.scrollHeight, innerWidth, innerHeight] }; });
try {
  for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    page.on("pageerror", (e) => console.log(w, "pageerror", String(e).slice(0, 200)));
    await page.goto(`http://localhost:${PORT}/foundation?view=lineup&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
    await page.getByTestId("lineup-modern").waitFor({ state: "visible", timeout: 300_000 });
    await page.locator(".elm-slot").first().waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log(w, "kein Platz sichtbar"));
    await page.waitForTimeout(3000);
    console.log(w, "einsatz", JSON.stringify(await seite(page)));
    await page.screenshot({ path: path.join(OUT, `einsatz-captain-${w}x${h}.png`) });
    for (const view of ["matchdayArena", "matchday"]) {
      await page.goto(`http://localhost:${PORT}/foundation?view=${view}&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
      const da = await page.getByTestId("spieltagswertung").waitFor({ state: "visible", timeout: 150_000 }).then(() => true).catch(() => false);
      if (da) {
        await page.waitForTimeout(2500);
        console.log(w, "spieltagswertung via", view, JSON.stringify(await seite(page)));
        await page.screenshot({ path: path.join(OUT, `spieltagswertung-captain-${w}x${h}.png`) });
        break;
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
