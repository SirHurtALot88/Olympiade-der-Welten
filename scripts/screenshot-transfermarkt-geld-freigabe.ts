// Abgleich-Aufnahmen Transfermarkt "Geld & Freigabe" (28.11.): echte App, 1920x1080 und 2560x1440, auf einer KOPIE des Live-Abbilds.
// AUFRUF: flock /tmp/oly-aufnahme.lock npx tsx scripts/screenshot-transfermarkt-geld-freigabe.ts   (OLY_APP_SQLITE_PATH=/tmp/abb/0g.sqlite)
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const SQLITE = process.env.OLY_APP_SQLITE_PATH ?? "/tmp/abb/0g.sqlite";
const PORT = process.env.SCREENSHOT_PORT ?? "3271";
const BASE = `http://localhost:${PORT}`;
const OUT = path.join(process.cwd(), "docs", "design", "transfermarkt-geld-freigabe-28-11");
const SAVE = "new-game-1795114260527-nzr0z9";
const TEAM = "D-P";

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  process.env.OLY_APP_SQLITE_PATH = SQLITE;
  const p = createPersistenceService();
  const gs = p.getSaveById(SAVE)!.gameState;
  p.saveSingleplayerState(SAVE, { ...gs, teams: gs.teams.map((t) => (t.teamId === TEAM ? { ...t, cash: 45.9 } : t)) });
  const server = spawn("npm", ["run", "dev"], { env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" }, stdio: "ignore", detached: true });
  try {
    for (let i = 0; i < 450; i += 1) {
      try {
        if ((await fetch(`${BASE}/foundation`, { signal: AbortSignal.timeout(40000) })).status < 500) break;
      } catch {
        /* warten */
      }
      await delay(2000);
    }
    const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    for (const [b, h] of [[1920, 1080], [2560, 1440]] as const) {
      const page = await (await browser.newContext({ viewport: { width: b, height: h } })).newPage();
      const errs: string[] = [];
      page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
      await page.goto(`${BASE}/foundation?view=marketV2&saveId=${SAVE}&team=${TEAM}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      const bd = page.getByTestId("season-briefing-backdrop");
      if (await bd.isVisible({ timeout: 15000 }).catch(() => false)) {
        await page.getByRole("button", { name: /^Erledigt$|^Später$/ }).first().click().catch(() => undefined);
      }
      await page.getByTestId("tm-zeile").first().waitFor({ state: "visible", timeout: 120000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, `app-1-markt-${b}.png`) });
      await page.getByTestId("tm-sort-abloese").click();
      await page.getByTestId("tm-zeile").nth(3).click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, `app-2-auswahl-${b}.png`) });
      await page.getByTestId("tm-weitere-filter").click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `app-3-filter-${b}.png`) });
      const m = await page.evaluate(() => {
        const g = document.querySelector("#g-geld") as HTMLElement | null;
        return { sh: document.documentElement.scrollHeight, ih: innerHeight, geld: g?.scrollHeight, geldC: g?.clientHeight };
      });
      console.log(b, JSON.stringify(m), errs.join("|"));
      await page.close();
    }
    await browser.close();
  } finally {
    if (server.pid) {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        /* beendet */
      }
    }
  }
}
void main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
