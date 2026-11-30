// ===================================================================================
// ABGLEICH-AUFNAHMEN START / NEUES SPIEL / WARTERAUM (30.11.): echte App neben dem Mockup, 1920x1080, 2560x1440, Stichprobe 1710x1112.
//
// Nimmt einen BEREITS LAUFENDEN Dev-Server (Auto-Export AUS, Spielstand-Kopie ueber OLY_APP_SQLITE_PATH) auf und das Mockup aus
// `public/mockups`. Danach setzt ein Python-Schritt je Ansicht "Mockup | App" nebeneinander (siehe docs/design/neues-spiel-modern-bau-30-11.md).
//
// AUFRUF: flock /tmp/oly-aufnahme.lock npx tsx scripts/screenshot-neues-spiel-bau.ts   (BASE_URL ueber SCREENSHOT_BASE, Ausgabe ueber SCREENSHOT_OUT)
// ===================================================================================
import fs from "node:fs/promises";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3123";
const OUT = process.env.SCREENSHOT_OUT ?? path.join(process.cwd(), "docs", "design", "neues-spiel-modern-bau-30-11", "roh");
const GROESSEN: Array<[number, number]> = [
  [1920, 1080],
  [2560, 1440],
  [1710, 1112],
];

async function aufnahme(page: Page, datei: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, datei), type: "png" });
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"], executablePath: process.env.CHROME_BIN || undefined });
  try {
    for (const [w, h] of GROESSEN) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const fehler: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") fehler.push(m.text());
      });
      page.on("pageerror", (e) => fehler.push(String(e)));
      const nurKlein = w === 1710;

      // ---- Spielstaende
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="start-spielstand-zeile"]', { timeout: 60000 });
      await aufnahme(page, `app-start-${w}.png`);
      const m = await ctx.newPage();
      await m.setViewportSize({ width: w, height: h });
      await m.goto(`${BASE}/mockups/neues-spiel-modern-30-11.html?v=start&still=1`, { waitUntil: "load" });
      await aufnahme(m, `mockup-start-${w}.png`);

      // ---- Neues Spiel (Battle, drei Menschen)
      await page.goto(`${BASE}/?v=neu`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="neues-spiel-klub"]', { timeout: 90000 });
      await page.click('[data-testid="new-game-mode-battle"]');
      await page.waitForSelector('[data-testid="neues-spiel-klub"]');
      await page.waitForTimeout(2500);
      const klick = async (pinsel: string, team: string) => {
        await page.click(`[data-testid="neues-spiel-pinsel-${pinsel}"]`);
        await page.click(`[data-testid="neues-spiel-klub"][data-team-id="${team}"]`);
      };
      await klick("chris", "D-P");
      await klick("franky", "M-S");
      await klick("ramona", "R-R");
      await page.click('[data-testid="neues-spiel-pruefen"]');
      await page.waitForSelector("text=geprüft · bereit", { timeout: 90000 });
      await aufnahme(page, `app-neu-${w}.png`);
      await m.goto(`${BASE}/mockups/neues-spiel-modern-30-11.html?v=neu&modus=battle&z=fertig&still=1`, { waitUntil: "load" });
      await aufnahme(m, `mockup-neu-${w}.png`);

      if (!nurKlein) {
        // ---- Online-Raum-Reiter
        await page.goto(`${BASE}/?v=raum`, { waitUntil: "networkidle" });
        await aufnahme(page, `app-raum-${w}.png`);

        // ---- Warteraum: Raum erstellen
        await page.waitForSelector('[data-testid="room-create"]:not([disabled])', { timeout: 30000 });
        await page.click('[data-testid="room-create"]');
        await page.waitForURL(/\/room\//, { timeout: 30000 });
        await page.waitForSelector('[data-testid="room-flow-controller"]', { timeout: 30000 });
        await aufnahme(page, `app-warteraum-${w}.png`);
        await m.goto(`${BASE}/mockups/neues-spiel-modern-30-11.html?v=raum&still=1`, { waitUntil: "load" });
        await aufnahme(m, `mockup-warteraum-${w}.png`);
      }

      // Seitenscroll und Ueberlauf je Ansicht pruefen
      for (const url of [`/`, `/?v=neu`, `/?v=raum`]) {
        await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(1200);
        const mass = await page.evaluate(() => ({
          scrollX: document.documentElement.scrollWidth - window.innerWidth,
          scrollY: document.documentElement.scrollHeight - window.innerHeight,
        }));
        console.log(`[mass ${w}x${h}] ${url}`, JSON.stringify(mass));
      }
      if (fehler.length) console.log(`[konsole ${w}]`, fehler.slice(0, 5));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

void main();
