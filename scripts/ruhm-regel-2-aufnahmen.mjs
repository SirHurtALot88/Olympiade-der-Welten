// Sichtpruefung Ruhm-Regel 2 (05.12.): je Reiter ein Bildpaar "Mockup | App" bei 1920x1080 und 2560x1440, auf einer Spielstand-Kopie.
//   RR_SAVE=<saveId> RR_TEAM=<teamId> RR_PORT=3295 flock /tmp/oly-aufnahme.lock node scripts/ruhm-regel-2-aufnahmen.mjs <ausgabeOrdner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const PORT = process.env.RR_PORT || "3295";
const PRE = process.env.RR_PRE || "app";
const SAVE = process.env.RR_SAVE;
const TEAM = process.env.RR_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/ruhm-regel-2-bau-05-12");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const REITER = [
  ["ruhm", "Truhen", "ruhm"],
  ["lager", "Besitz", "lager"],
  ["familien", "Katalog", "familien"],
  ["phase2", "Phase 2", "phase2"],
];
try {
  for (const [w, h] of (process.env.RR_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number))) {
    if (process.env.RR_OHNE_MOCKUP !== "1") {
    const mock = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" })).newPage();
    await mock.goto(`http://localhost:${PORT}/mockups/ruhm-truhen-modern-05-12.html`, { waitUntil: "domcontentloaded" });
    await mock.evaluate(() => document.body.classList.add("still"));
    for (const [id] of REITER) {
      await mock.locator(`button[data-ansicht="${id}"]`).first().click();
      await mock.waitForTimeout(500);
      await mock.screenshot({ path: path.join(OUT, `mockup-${id}-${w}.png`) });
    }
    }
    // App
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" })).newPage();
    page.setDefaultTimeout(240000);
    await page.goto(`http://localhost:${PORT}/foundation?view=ausruestung&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.getByTestId("ausruestung-modern").waitFor({ state: "visible", timeout: 300000 });
    // Liegt eine offene Truhe, zuerst das Blatt aufnehmen und dann einen Fund waehlen (sonst deckt es die Reiter zu).
    if (await page.getByTestId("kiste-blatt").isVisible().catch(() => false)) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, `${PRE}-blatt-${w}.png`) });
      await page.getByTestId("fund-0").click();
      await page.getByTestId("kiste-blatt").waitFor({ state: "hidden", timeout: 60000 });
    }
    for (const [id, titel] of REITER) {
      await page.getByTestId("ausruestung-modern").locator("button", { hasText: titel }).first().click();
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const se = document.scrollingElement;
        const ueber = [...document.querySelectorAll(".rr *")].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "visible" && e.children.length === 0 && e.textContent && e.clientWidth > 0).slice(0, 5).map((e) => (e.className || e.tagName) + ":" + e.textContent.slice(0, 30));
        return { scroll: [se.scrollWidth, se.scrollHeight, innerWidth, innerHeight], ueber };
      });
      console.log(w, id, JSON.stringify(m));
      await page.screenshot({ path: path.join(OUT, `${PRE}-${id}-${w}.png`) });
    }
  }
} finally {
  await browser.close();
}
