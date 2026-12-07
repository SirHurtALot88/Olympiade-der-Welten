// SICHTPRUEFUNG AUSRUESTUNG IN DER ARENA-AUFSCHLUESSELUNG (07.12., docs/design/ausruestung-phase2-seiten-06-12/abgleich.md, Abschnitt Arena).
// Arena-Vorraum auf einer Spielstand-KOPIE, deren Team Teile traegt (vorher ausruestung-seiten-aufnahmen.mjs oder "Automatisch ausruesten"):
// jeder Wert-Knopf (arena-wert-knopf) oeffnet die Aufschluesselung; aufgenommen wird die erste mit dem Schritt "Ausruestung".
//   AA_SAVE=<saveId> AA_TEAM=D-P AA_PORT=3377 flock -w 900 /tmp/oly-aufnahme.lock timeout 600 node scripts/ausruestung-arena-aufschluesselung-aufnahme.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const PORT = process.env.AA_PORT || "3377";
const SAVE = process.env.AA_SAVE || "new-game-1795114260527-nzr0z9";
const TEAM = process.env.AA_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/ausruestung-phase2-seiten-06-12");
const VPS = (process.env.AA_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    await page.goto(`http://localhost:${PORT}/foundation?view=matchdayArena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
    await page.getByTestId("arena-wert-knopf").first().waitFor({ state: "visible", timeout: 200_000 });
    await page.waitForTimeout(2500);
    const knoepfe = page.getByTestId("arena-wert-knopf");
    const n = await knoepfe.count();
    console.log(`${w}: ${n} Wert-Knoepfe`);
    let gefunden = false;
    for (let i = 0; i < n && !gefunden; i++) {
      await knoepfe.nth(i).click({ timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      const pop = page.locator(".aw-pop").first();
      if (!(await pop.isVisible().catch(() => false))) continue;
      const text = await pop.innerText().catch(() => "");
      if (/Ausrüstung/.test(text)) {
        gefunden = true;
        console.log(`  Knopf ${i}: Schritt "Ausrüstung" gefunden`);
        await page.mouse.move(w - 4, h - 4);
        await page.screenshot({ path: path.join(OUT, `app-arena-aufschluesselung-${w}x${h}.png`) });
      } else {
        await page.keyboard.press("Escape").catch(() => undefined);
        await page.mouse.click(w - 4, Math.round(h / 2)).catch(() => undefined);
      }
    }
    if (!gefunden) { console.log("  kein Schritt Ausrüstung gesehen"); await page.screenshot({ path: path.join(OUT, `app-arena-aufschluesselung-ohne-${w}x${h}.png`) }); }
    await ctx.close();
  }
} finally { await browser.close(); }
