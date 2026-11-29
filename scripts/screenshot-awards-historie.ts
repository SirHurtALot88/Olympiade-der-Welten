/* eslint-disable no-console */
/**
 * AUFNAHMEN AUS DER ECHTEN APP fuer Awards, Medaillen und Historie (29.11., docs/design/awards-historie-bau-29-11.md).
 * Liest die Wegwerf-Kopie (`scripts/baue-awards-historie-wegwerfkopie.ts`), startet den Dev-Server (Auto-Export AUS) gegen genau diese Datei und
 * nimmt jede Ansicht bei 1920x1080, 2560x1440 und 1710x1112 auf. Immer unter `flock /tmp/oly-aufnahme.lock` aufrufen.
 *
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/awards-historie.sqlite OLY_SHOT_SAVE=<saveId> npx tsx scripts/screenshot-awards-historie.ts
 */
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

import { createPersistenceService } from "@/lib/persistence/persistence-service";

const PORT = process.env.SCREENSHOT_PORT ?? "3217";
const BASE_URL = `http://localhost:${PORT}`;
const OUT = path.join(process.cwd(), "docs", "design", "awards-historie-bau-29-11");
const SQLITE = process.env.OLY_APP_SQLITE_PATH ?? "";
const SAVE = process.env.OLY_SHOT_SAVE ?? "";

async function erreichbar(ms: number) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ms);
    const r = await fetch(`${BASE_URL}/foundation`, { cache: "no-store", signal: c.signal });
    clearTimeout(t);
    return r.status < 500;
  } catch {
    return false;
  }
}

async function schliesseBriefing(page: Page) {
  const backdrop = page.getByTestId("season-briefing-backdrop");
  if (!(await backdrop.isVisible().catch(() => false))) return;
  for (const name of [/^Erledigt$/, /^Später$/]) {
    const b = page.getByRole("button", { name });
    if (await b.isVisible().catch(() => false)) {
      await b.click();
      break;
    }
  }
  await backdrop.waitFor({ state: "hidden", timeout: 20_000 }).catch(() => undefined);
}

async function main() {
  if (!/^\/tmp\//.test(SQLITE) || !SAVE) throw new Error("OLY_APP_SQLITE_PATH (unter /tmp) und OLY_SHOT_SAVE setzen.");
  await fs.mkdir(OUT, { recursive: true });
  const gs = createPersistenceService().getSaveById(SAVE)!.gameState;
  const mensch = gs.teams.find((t) => t.humanControlled) ?? gs.teams[0]!;
  const snaps = [...(gs.seasonState.seasonSnapshots ?? [])].sort((a, b) => a.seasonId.localeCompare(b.seasonId, "de", { numeric: true }));
  const mvp = [...snaps].reverse().flatMap((s) => s.awardsVergabe?.spieler ?? []).find((z) => z.awardId === "mvp" && z.stufe === 1);
  const spielerId = mvp?.playerId ?? gs.rosters[0]!.playerId;
  const gold = snaps.flatMap((s) => s.medaillenVergabe?.medaillen ?? []).find((m) => m.platz === 1);
  const teamMitMedaille = gold?.teamId ?? mensch.teamId;
  console.log(`[aufnahme] Team ${mensch.teamId}, Medaillenteam ${teamMitMedaille}, Spieler ${spielerId}, Archiv ${snaps.length} Saisons`);

  const server: ChildProcess = spawn("npm", ["run", "dev"], {
    env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  console.log(`[aufnahme] Dev-Server PID ${server.pid}`);
  let browser: Browser | null = null;
  try {
    const frist = Date.now() + 900_000;
    while (!(await erreichbar(40_000))) {
      if (Date.now() > frist) throw new Error("Dev-Server nicht erreichbar");
      await delay(2000);
    }
    browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    const GROESSEN: Array<[number, number]> = [[1920, 1080], [2560, 1440], [1710, 1112]];
    const aufnahme = async (name: string, query: Record<string, string>, warte: string | null, vorher: (p: Page) => Promise<void> = async () => undefined) => {
      if (process.env.OLY_SHOT_NUR && !new RegExp(process.env.OLY_SHOT_NUR).test(name)) return;
      for (const [b, h] of GROESSEN) {
        for (let versuch = 1; versuch <= 3; versuch += 1) {
          const ctx = await browser!.newContext({ viewport: { width: b, height: h }, deviceScaleFactor: 1 });
          try {
            const page = await ctx.newPage();
            const fehler: string[] = [];
            page.on("pageerror", (e) => fehler.push(String(e).slice(0, 200)));
            const url = new URL("/foundation", BASE_URL);
            for (const [k, v] of Object.entries({ saveId: SAVE, ...query })) url.searchParams.set(k, v);
            await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
            await schliesseBriefing(page);
            await page.getByTestId("foundation-regieband").waitFor({ state: "visible", timeout: 120_000 });
            await page.waitForFunction(() => !/WIRD GELADEN/i.test(document.body.innerText), undefined, { timeout: 150_000 }).catch(() => undefined);
            await page.waitForTimeout(1500);
            await schliesseBriefing(page);
            await page.waitForTimeout(5000);
            // Die Spielfluss-Weiche springt beim ersten Laden auf die Taktik; ein zweiter Aufruf haelt die gewuenschte Ansicht.
            if (!page.url().includes(`view=${query.view}`)) {
              await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
              await page.waitForTimeout(5000);
            }
            console.log(`[aufnahme] URL ${page.url().replace(BASE_URL, "")} h1=${(await page.locator("h1").first().textContent().catch(() => null)) ?? "-"}`);
            if (warte) await page.getByTestId(warte).first().waitFor({ state: "visible", timeout: 150_000 });
            await vorher(page);
            await page.waitForTimeout(900);
            const messung = await page.evaluate(() => ({ scrollH: document.documentElement.scrollHeight - window.innerHeight, scrollB: document.documentElement.scrollWidth - window.innerWidth }));
            await page.screenshot({ path: path.join(OUT, `app-${name}-${b}.png`) });
            console.log(`[aufnahme] app-${name}-${b}.png  Seitenscroll v=${messung.scrollH} h=${messung.scrollB}  Fehler=${fehler.length}${fehler.length ? ` ${fehler[0]}` : ""}`);
            await ctx.close();
            break;
          } catch (e) {
            console.log(`[aufnahme] ${name} ${b} Versuch ${versuch}: ${String(e).slice(0, 140)}`);
            await ctx.close().catch(() => undefined);
          }
        }
      }
    };
    const profil = async (p: Page) => {
      await p.getByTestId("team-reiter-profile").click();
      await p.getByTestId("team-medaillen-oeffnen").waitFor({ state: "visible", timeout: 60_000 });
    };
    await aufnahme("historie-teams-liga1", { view: "allTimeTable" }, "historie-ewig");
    await aufnahme("historie-teams-liga2", { view: "allTimeTable" }, "historie-ewig", async (p) => {
      await p.getByRole("button", { name: /^Liga 2/ }).first().click();
    });
    await aufnahme("historie-spieler", { view: "allTimeTable" }, "historie-ewig", async (p) => {
      await p.getByRole("group", { name: "Sicht" }).getByRole("button", { name: "Spieler" }).click();
    });
    await aufnahme("team-profil", { view: "teams", team: teamMitMedaille }, "team-modern", profil);
    await aufnahme("team-medaillen", { view: "teams", team: teamMitMedaille }, "team-modern", async (p) => {
      await profil(p);
      await p.getByTestId("team-medaillen-oeffnen").click();
    });
    await aufnahme("team-disziplinen", { view: "teams", team: teamMitMedaille }, "team-modern", async (p) => {
      await profil(p);
      await p.getByTestId("team-medaillen-oeffnen").click();
      await p.getByTestId("medaillen-sicht-disziplinen").click();
    });
    await aufnahme("team-disziplin-detail", { view: "teams", team: teamMitMedaille }, "team-modern", async (p) => {
      await profil(p);
      await p.getByTestId("team-medaillen-oeffnen").click();
      await p.getByTestId("medaillen-sicht-disziplinen").click();
      await p.locator('[data-testid^="disziplin-uebersicht-"]').first().click();
    });
    await aufnahme("achievements", { view: "playerProfile", tab: "achievements", playerId: spielerId }, "spielerprofil-tab-achievements");
    await aufnahme("vergleich-karriere", { view: "playerProfile", tab: "career", playerId: spielerId }, "spielerprofil-tab-karriere");
    await aufnahme("achievements-leer", { view: "playerProfile", tab: "achievements", playerId: gs.rosters.find((r) => r.playerId !== spielerId)!.playerId }, "spielerprofil-tab-achievements");
  } finally {
    await browser?.close().catch(() => undefined);
    try {
      if (server.pid) process.kill(-server.pid, "SIGTERM");
    } catch {
      /* schon beendet */
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
