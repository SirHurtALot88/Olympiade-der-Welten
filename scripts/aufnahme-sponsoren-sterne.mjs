#!/usr/bin/env node
/**
 * AUFNAHMEN DER STERNE-SPONSORENSEITE (07.12., Mockup-Abgleich). Laeuft gegen einen gestarteten Prod-Server auf einer KOPIE des Abbilds
 * (scripts/sponsor-sterne-vorschau-kopie.ts zieht den Stempel dort vor). Immer unter der Aufnahme-Sperre:
 *
 *   flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/aufnahme-sponsoren-sterne.mjs --url http://localhost:3391 \
 *     --save <saveId> --team <teamId> --out docs/design/sponsoren-sterne-bau-07-12 --praefix a --ansichten angebote,vertrag
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const URL_BASIS = arg("url", "http://localhost:3391");
const SAVE = arg("save", "");
const TEAM = arg("team", "");
const OUT = arg("out", "docs/design/sponsoren-sterne-bau-07-12");
const PRAEFIX = arg("praefix", "app");
const ANSICHTEN = arg("ansichten", "angebote,vertrag,saison").split(",");
const VPS = arg("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const REITER = { angebote: "Angebote", vertrag: "Vertrag im Detail", saison: "Ziele und Prämien" };
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    const page = await ctx.newPage();
    const fehler = [];
    page.on("console", (m) => m.type() === "error" && fehler.push(m.text().slice(0, 200)));
    const q = new URLSearchParams({ view: "prize", team: TEAM, saveId: SAVE });
    await page.goto(`${URL_BASIS}/foundation?${q}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    if (/\/login/.test(page.url())) throw new Error("App verlangt Anmeldung");
    await page.waitForSelector('[data-testid="sponsoren-sterne"]', { timeout: 300000 });
    await page.waitForTimeout(2500);
    for (const a of ANSICHTEN) {
      await page.getByRole("button", { name: new RegExp(REITER[a]) }).first().click().catch(async () => {
        await page.getByText(REITER[a], { exact: false }).first().click();
      });
      await page.waitForTimeout(1500);
      const datei = path.join(OUT, `${PRAEFIX}-${a}-${w}.png`);
      await page.screenshot({ path: datei });
      const mass = await page.evaluate(() => {
        const s = document.querySelector('[data-testid="sponsoren-sterne"]');
        const gekappt = [...(s?.querySelectorAll("*") ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === "ellipsis" && e.textContent?.trim()).map((e) => e.textContent.trim().slice(0, 40));
        return { seiteScroll: document.documentElement.scrollHeight > window.innerHeight + 2, innenScroll: s ? s.scrollHeight > s.clientHeight + 2 : null, gekappt: gekappt.slice(0, 12) };
      });
      console.log(`${datei}  ${JSON.stringify(mass)}`);
    }
    if (fehler.length) console.log(`Konsolenfehler ${w}x${h}: ${fehler.slice(0, 5).join(" | ")}`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
