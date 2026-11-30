// ===================================================================================
// ECHTER DURCHLAUF "NEUES SPIEL" (30.11., Bau der neuen Startseite): legt ueber die Oberflaeche ein Battle-Spiel mit einem Menschen
// (Chris, Delegation "Voll KI", Fog of War aus, Sandbox) an und folgt dem Weg: Blatt "Spielstand angelegt" -> Saison-Info -> Foundation.
//
// Der Dev-Server laeuft auf einer KOPIE der Live-Datenbank (OLY_APP_SQLITE_PATH), Auto-Export AUS. Das angelegte Spiel ist ein
// Wegwerf-Spielstand in dieser Kopie. Aufruf siehe scripts/screenshot-neues-spiel-bau.ts (gleiche Variablen).
// ===================================================================================
import fs from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

const BASE = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:3123";
const OUT = process.env.SCREENSHOT_OUT ?? path.join(process.cwd(), "docs", "design", "neues-spiel-modern-bau-30-11", "roh");

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"], executablePath: process.env.CHROME_BIN || undefined });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const antworten: string[] = [];
    page.on("response", async (r) => {
      if (r.url().includes("/api/new-game")) {
        const req = r.request().postData() ?? "";
        antworten.push(`${r.status()} ${req.includes('"dryRun":false') ? "ANLEGEN" : "vorschau"}`);
      }
    });
    await page.goto(`${BASE}/?v=neu`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="neues-spiel-klub"]', { timeout: 120000 });
    await page.click('[data-testid="new-game-mode-battle"]');
    await page.waitForTimeout(2500);
    await page.click('[data-testid="neues-spiel-stufe-chris-voll_ki"]');
    await page.click('[data-testid="neues-spiel-nebel"]');
    await page.click('[data-testid="neues-spiel-sandbox"]');
    await page.fill('[data-testid="neues-spiel-name"]', "Bau-Test 30.11. (Wegwerf)");
    await page.click('[data-testid="neues-spiel-anlegen"]');
    await page.waitForSelector('[data-testid="neues-spiel-angelegt"]', { timeout: 180000 });
    await page.screenshot({ path: path.join(OUT, "app-angelegt-1920.png") });
    console.log("[e2e] Blatt da, Aufrufe:", antworten.join(" | "));
    await page.click('[data-testid="neues-spiel-zur-saison-info"]');
    await page.waitForURL(/\/foundation/, { timeout: 60000 });
    console.log("[e2e] URL", page.url());
    await page.waitForTimeout(15000);
    await page.screenshot({ path: path.join(OUT, "app-foundation-nach-anlegen-1920.png") });
    const text = (await page.locator("body").innerText()).slice(0, 600).replace(/\s+/g, " ");
    console.log("[e2e] Foundation-Text:", text);
  } finally {
    await browser.close();
  }
}

void main();
