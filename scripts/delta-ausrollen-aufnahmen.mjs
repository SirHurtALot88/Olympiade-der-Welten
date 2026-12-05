// Sichtpruefung Delta-Ausrollen (05.12.): Finanzen, Kredite, Gebaeude, Saisonstand, Nach dem Spieltag bei 1920x1080 auf einer Spielstand-Kopie.
//   DA_SAVE=<saveId> DA_TEAM=<teamId> DA_PORT=3295 flock /tmp/oly-aufnahme.lock node scripts/delta-ausrollen-aufnahmen.mjs <ausgabeOrdner> <praefix>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const PORT = process.env.DA_PORT || "3295";
const SAVE = process.env.DA_SAVE;
const TEAM = process.env.DA_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/delta-ausrollen-05-12");
const PRE = process.argv[3] || "nachher";
const SEITEN = (process.env.DA_SEITEN || "finances,credits,facilities-overview-v2,season-v2,nach-dem-spieltag").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: "dark" })).newPage();
  page.setDefaultTimeout(240000);
  for (const view of SEITEN) {
    await page.goto(`http://localhost:${PORT}/foundation?view=${view}&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.waitForTimeout(Number(process.env.DA_WARTE || 15000));
    const m = await page.evaluate(() => {
      const f = (s) => [...document.querySelectorAll(s)].slice(0, 4).map((e) => [e.textContent.trim().slice(0, 24), getComputedStyle(e).color]);
      return { url: location.search, scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight], plus: f(".bc-delta.bc-plus"), minus: f(".bc-delta.bc-minus"), nDelta: document.querySelectorAll(".bc-delta").length };
    });
    console.log(PRE, view, JSON.stringify(m));
    await page.screenshot({ path: path.join(OUT, `${PRE}-${view}.png`) });
  }
} finally {
  await browser.close();
}
