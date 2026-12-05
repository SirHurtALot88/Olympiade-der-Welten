// Sichtpruefung Team-Seite (05.12.): Kader- und Vertraege-Reiter bei 1920x1080 und 2560x1440 auf einer Spielstand-Kopie.
//   TS_SAVE=<saveId> TS_TEAM=<teamId> TS_PORT=3295 flock /tmp/oly-aufnahme.lock node scripts/team-seite-aufnahmen.mjs <ausgabeOrdner> <praefix>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const PORT = process.env.TS_PORT || "3295";
const SAVE = process.env.TS_SAVE;
const TEAM = process.env.TS_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/team-seite-fixes-05-12");
const PRE = process.argv[3] || "nachher";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of (process.env.TS_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number))) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" })).newPage();
    page.setDefaultTimeout(240000);
    for (const tab of ["roster", "contracts"]) {
      if (tab === "roster") await page.goto(`http://localhost:${PORT}/foundation?view=teams&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
      await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 300000 });
      await page.getByTestId(`team-reiter-${tab}`).click();
      await page.waitForTimeout(3000);
      const m = await page.evaluate(() => {
        const col = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).color : null; };
        return {
          tab: document.querySelector("[data-testid=team-modern]")?.getAttribute("data-tab"),
          scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight],
          plus: col(".bc-plus"), minus: col(".bc-minus"),
          delta: [...document.querySelectorAll(".bc-delta")].slice(0, 3).map((e) => [e.textContent, getComputedStyle(e).color]),
        };
      });
      console.log(PRE, tab, w, JSON.stringify(m));
      await page.screenshot({ path: path.join(OUT, `${PRE}-${tab}-${w}.png`) });
    }
  }
} finally {
  await browser.close();
}
