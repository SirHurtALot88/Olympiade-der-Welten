// Aufnahmen fuer docs/design/vorstand-gespraech-bau-13-12/ (Sichtkopie des Live-Abbilds, Regel auf "neu" gestempelt).
// Aufruf: flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/aufnahme-vorstand-gespraech-13-12.mjs <url> <saveId> <teamId> <ausgabe>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";

const [URL_BASIS, SAVE, TEAM, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const log = (s) => console.log(s);
for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => log(`[${w}] pageerror ${e.message}`));
  const snap = (n) => page.screenshot({ path: `${OUT}/${n}-${w}.png` });
  const klick = async (id) => { await page.locator(`[data-testid="${id}"]`).first().click({ timeout: 8000 }).catch(() => log(`[${w}] fehlt ${id}`)); await page.waitForTimeout(700); };
  await page.goto(`${URL_BASIS}/foundation?view=homeV2&tab=office&saveId=${SAVE}&team=${TEAM}`, { waitUntil: "domcontentloaded", timeout: 300000 });
  await page.waitForTimeout(8000);
  await page.getByText("Gespräch", { exact: false }).first().click().catch(() => log(`[${w}] Reiter fehlt`));
  await page.waitForSelector('[data-testid="office-gespraech"]', { timeout: 120000 }).catch(() => log(`[${w}] Gespraech nicht sichtbar`));
  await page.waitForTimeout(1500);
  await snap("01-einstieg");
  const sc = async (n) => log(`[${w}] ${n} Scroll ${JSON.stringify(await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })))}`);
  await sc("einstieg");
  await klick("office-bitte-ziel");
  await snap("02-ziel-waehlen");
  await page.locator('[data-testid^="office-ziel-"]').first().click().catch(() => log(`[${w}] kein Ziel`));
  await page.waitForTimeout(900);
  await snap("03-ersatzangebote");
  await page.locator(`[data-testid^="office-angebot-"]`).first().click().catch(() => log(`[${w}] kein Ersatz`));
  await page.waitForTimeout(900);
  await snap("04-gegenleistung");
  await sc("gegenleistung");
  if (w === 2560) {
    await page.locator('[data-testid^="office-zusage-"]:not([disabled])').first().click().catch(() => {});
    await page.waitForTimeout(500);
    await klick("office-antrag-stellen");
    await page.waitForTimeout(1500);
    await snap("05-antwort");
    await klick("office-annehmen");
    await page.waitForTimeout(1500);
    await snap("06-ergebnis");
  }
  await ctx.close();
}
await browser.close();
