// ===================================================================================
// AUFNAHMEN: Training, Im-Blick-Spalte kompakt und Hover-Tooltips (26.11., docs/design/training-kompakt-26-11.md).
// Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE des Live-Abbilds:
//
//   git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz | gunzip -c > /tmp/abbild.sqlite
//   flock /tmp/oly-aufnahme.lock env OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite \
//     npx tsx scripts/screenshot-training-kompakt.ts --phase nachher --team D-P
//
// Je Viewport (1920x1080, 2560x1440, 1710x1112): Kader mit gewaehltem Spieler (Warn-Plakette), Zielwerte der rechten Spalte
// (Sichtbarkeit von Plan und "Plan aendern" ohne Scrollen) und ein offener Tooltip der Warn-Plakette.
// ===================================================================================
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const PORT = process.env.SCREENSHOT_PORT ?? "3231";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const PHASE = arg("phase", "nachher");
const OUTPUT_DIR = path.join(process.cwd(), "docs", "design", "training-kompakt-26-11");
const GROESSEN = [
  { breite: 1920, hoehe: 1080 },
  { breite: 2560, hoehe: 1440 },
  { breite: 1710, hoehe: 1112 },
];

function startServer(): ChildProcess {
  const child = spawn("npx", ["tsx", "server.ts"], {
    env: { ...process.env, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stdout?.on("data", (chunk) => process.stdout.write(`[srv] ${chunk}`));
  child.stderr?.on("data", (chunk) => process.stderr.write(`[srv] ${chunk}`));
  return child;
}

async function waitForServer(timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/api/health`, { cache: "no-store" });
      if (response.status < 500) return;
    } catch {
      // noch nicht oben
    }
    await delay(2000);
  }
  throw new Error("Server wurde nicht rechtzeitig erreichbar.");
}

async function schliesseBriefing(page: Page) {
  for (let i = 0; i < 6; i += 1) {
    const backdrop = page.getByTestId("season-briefing-backdrop");
    if (!(await backdrop.isVisible().catch(() => false))) return;
    const knopf = page.getByRole("button", { name: /^(Erledigt|Später)$/ }).first();
    if (await knopf.isVisible().catch(() => false)) await knopf.click();
    await page.waitForTimeout(500);
  }
}

async function aufnehmen() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", "trainingCompact");
  url.searchParams.set("saveId", save.saveId);
  url.searchParams.set("team", TEAM);
  const server = startServer();
  let browser: Browser | null = null;
  const messung: Record<string, unknown> = {};
  try {
    await waitForServer(300_000);
    browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? undefined, args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
    for (const groesse of GROESSEN) {
      const ctx = await browser.newContext({ viewport: { width: groesse.breite, height: groesse.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
      await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 600_000 });
      await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
      await page.getByTestId("training-modern").waitFor({ state: "visible", timeout: 300_000 });
      await page.waitForTimeout(4000);
      await schliesseBriefing(page);
      await page.waitForTimeout(800);

      // Ein Spieler MIT Warn-Plakette (Bremse) in der Kader-Tabelle waehlen.
      const plakette = page.getByTestId("training-bremse-zeichen").first();
      const zeile = page.getByTestId("training-kader-tabelle").locator("[role=row], tr, .bc-tz").filter({ has: plakette }).first();
      if (await zeile.isVisible().catch(() => false)) await zeile.click();
      else await plakette.click().catch(() => undefined);
      await page.waitForTimeout(1500);

      const blick = page.getByTestId("training-im-blick");
      const m = await blick.evaluate((el) => {
        const koerper = el.querySelector<HTMLElement>(".te-blick__koerper")!;
        const knopf = el.querySelector<HTMLElement>('[data-testid="training-plan-aendern"]')!;
        const plan = el.querySelector<HTMLElement>(".te-blick__plan .bc-seg")!;
        const kr = koerper.getBoundingClientRect();
        const kn = knopf.getBoundingClientRect();
        const pr = plan.getBoundingClientRect();
        return {
          koerperScrollHoehe: koerper.scrollHeight,
          koerperSichtHoehe: koerper.clientHeight,
          scrollt: koerper.scrollHeight > koerper.clientHeight + 1,
          knopfUnten: Math.round(kn.bottom),
          koerperUnten: Math.round(kr.bottom),
          knopfSichtbar: kn.bottom <= kr.bottom + 1 && kn.top >= kr.top,
          planSichtbar: pr.bottom <= kr.bottom + 1 && pr.top >= kr.top,
          fenster: window.innerHeight,
        };
      });
      messung[`${groesse.breite}x${groesse.hoehe}`] = m;
      console.log(`[messung ${groesse.breite}]`, JSON.stringify(m));
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${PHASE}-kader-${groesse.breite}.png`) });
      await blick.screenshot({ path: path.join(OUTPUT_DIR, `${PHASE}-im-blick-${groesse.breite}.png`) });

      // Tooltip der Warn-Plakette: Maus drauf, Aufnahme des ganzen Fensters.
      await plakette.scrollIntoViewIfNeeded().catch(() => undefined);
      await plakette.hover();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${PHASE}-tooltip-${groesse.breite}.png`) });
      // Letzte sichtbare Plakette (am unteren Rand der Tabelle) fuer den Randfall.
      const alle = page.getByTestId("training-bremse-zeichen");
      const n = await alle.count();
      if (n > 1) {
        await page.mouse.move(5, 5);
        await alle.nth(n - 1).scrollIntoViewIfNeeded().catch(() => undefined);
        await alle.nth(n - 1).hover();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUTPUT_DIR, `${PHASE}-tooltip-unten-${groesse.breite}.png`) });
      }
      await ctx.close();
    }
    await fs.writeFile(path.join(OUTPUT_DIR, `${PHASE}-messung.json`), JSON.stringify(messung, null, 2));
  } finally {
    await browser?.close();
    try {
      process.kill(-server.pid!, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}

aufnehmen().catch((error) => {
  console.error(error);
  process.exit(1);
});
