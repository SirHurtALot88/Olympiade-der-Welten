// Aufnahmen fuer docs/design/bauzeit-07-12/ (Sichtprüfung am aktuellen Spielstand, Prod-Server auf eigenem Port, Sicht-Kopie des Live-Abbilds).
// Aufruf: flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/aufnahme-bauzeit-07-12.mjs <url> <saveId> <teamId> <ausgabe>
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
  await page.goto(`${URL_BASIS}/foundation?view=facilitiesOverviewV2&saveId=${SAVE}&team=${TEAM}`, { waitUntil: "domcontentloaded", timeout: 300000 });
  await page.waitForSelector('[data-testid="gebaeude-liste"]', { timeout: 240000 }).catch(() => log(`[${w}] Gebaeude-Liste nicht sichtbar`));
  await page.waitForTimeout(3000);
  await snap("01-liste");
  log(`[${w}] Bauzeit-Spalten: ${await page.locator('[data-testid^="gebaeude-bauzeit-"]').count()}, im Bau: ${await page.locator('[data-testid^="gebaeude-bau-"]').count()}`);
  const sw = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
  log(`[${w}] Seitenscroll ${JSON.stringify(sw)}`);
  // Zeile im Bau waehlen
  await page.locator('[data-testid="gebaeude-zeile-recovery_center"]').click().catch(() => log(`[${w}] Zeile recovery_center fehlt`));
  await page.waitForTimeout(800);
  await snap("02-blatt-im-bau");
  // Zeile ohne Bau, Stufe 1 (Bauzeit 1 Spieltag)
  await page.locator('[data-testid="gebaeude-zeile-training_center"]').click().catch(() => {});
  await page.waitForTimeout(800);
  await snap("03-blatt-naechster-ausbau");
  // Vorschau pruefen (Server-Antwort mit Bauzeit)
  await page.locator('[data-testid="gebaeude-tun"]').click().catch(() => {});
  await page.waitForTimeout(2500);
  await snap("04-blatt-vorschau");
  // Filter im Bau
  await page.locator('[data-testid="gebaeude-filter-bau"]').click().catch(() => log(`[${w}] Filter im Bau fehlt`));
  await page.waitForTimeout(600);
  await snap("05-filter-im-bau");
  await page.locator('[data-testid="gebaeude-filter-bau"]').click().catch(() => {});
  // Kartenansicht
  await page.getByRole("button", { name: "Karten" }).click().catch(() => {});
  await page.waitForTimeout(600);
  await snap("06-karten");
  await ctx.close();
}
await browser.close();
